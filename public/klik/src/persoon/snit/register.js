/* Persoon: register van de snitfamilies (M3-K; ontwerp 06 v2 §2.1 en §3.7, docs/revamp/bouw/STIJL.md §1).
 *
 * Het aanhaakpunt tussen de tekenlijst (persoon-lijst.js) en de snitgeneratoren in deze map. Eén tabel familie → functie;
 * elke familie zet zichzelf erin met `Snit.zet(familie, { snitten, teken })`.
 *
 *   Snit.familie(snit)                 → naam van de familie of null
 *   Snit.teken(V, A, stuk, c)          → tekent één stuk uit `spec.stukken` (false als de snit onbekend is)
 *   Snit.ankers(k, kant)               → de ankerpunten van het lichaam voor een aanzicht (zie hieronder)
 *   Snit.Z_EXTRA                       → lagen die de kleding gebruikt en die in de z-tabel van de tekenlijst moeten
 *   Snit.verzamel(kant, lod, Z)        → kleine verzamelaar met dezelfde vormen als de tekenlijst (tests, contactvel)
 *
 * V  = de verzamelaar van de tekenlijst: V.vorm(laag, d, tonen, o), V.vlak(laag, d, kleur, a, deel), V.lijn(...), V.lod (0..2)
 * c  = { kant, h: Persoon._hulp, huid: tonen van de huid, stukken: alle stukken van de spec, capuchon: bool }
 *
 * Ankers (A). Kleding hangt alleen aan deze benoemde punten, nooit aan vaste coördinaten. Alles in absolute eenheden
 * (1 = 5 mm) na de houding. `l` is beeldlinks, `r` beeldrechts; in het zijaanzicht (kijkt naar rechts) is `l` de rug en `r`
 * de buik. Bron is het kader van de tekenlijst (M3-04): de vaste ankers `k.anker` (kruin, nek, schouder, elleboog, pols, heup,
 * knie, enkel; .l en .r van de persoon), `k.warp` (romp in rust → houding) en `k.romp` (rompomtrek in rust). `ankersUitAnker`
 * zet die om naar deze vorm; schermkant +1 is in het vooraanzicht .l, in het achteraanzicht .r en opzij .l (de nabije kant).
 * Een oud kader zonder `k.anker` (M1-17) gaat via `ankersUitKader`.
 *   kant, cx, vloer, s (lengtefactor), fig ('m','v','n'), borst (0..1), lw (ledematen), zone {schouder, borst, taille, heup}
 *   romp: [{ n, l:[x,y], r:[x,y] }] van boven naar onder: nek, trap, schouder, oksel, borst, onderborst, taille, heup
 *   hals: [x,y]                       midden van de halslijn aan de zichtkant (voor: kuiltje, achter: nekwervel)
 *   kruis: [x,y]
 *   arm[-1|1]:  { sg, sh, elb, pols, ver }      schouderkop, elleboog, pols; ver = achter de romp (zij)
 *   been[-1|1]: { sg, heup, knie, enkel, ver, vrij, stand }
 *   hoofd: { c:[x,y], rx, ry, kin:[x,y], kruin:[x,y] }
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;

  const FAMILIES = {};
  const PER_SNIT = {};
  function zet(familie, def) {
    FAMILIES[familie] = def;
    for (const s of def.snitten) PER_SNIT[s] = familie;
  }
  // In Node laden de families zichzelf pas als iemand ze vraagt (geen kringverwijzing met de tekenlijst).
  const NODE_FAMILIES = ['shirt', 'trui', 'broek', 'jas', 'pak', 'jurk', 'schoenen', 'hoed', 'tas', 'gezicht-oor', 'nek-pols', 'ring-handen'];
  let geladen = false;
  function laad() {
    if (geladen || !NODE) return;
    geladen = true;
    for (const f of NODE_FAMILIES) { try { require('./' + f + '.js'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; } }
  }
  function familie(snit) { laad(); return PER_SNIT[snit] || null; }
  function teken(V, A, stuk, c) {
    laad();
    const f = PER_SNIT[stuk.snit];
    if (!f) return false;
    FAMILIES[f].teken(V, A, stuk, c);
    return true;
  }

  /* ---------------------------------------------------------------- z-tabel (aanvulling) ----
     De tekenlijst is eigenaar van de z-tabel (Persoon.Z). De kleding gebruikt daarnaast deze lagen; ze moeten in Persoon.Z
     komen (tot dan vult `verzamel` ze aan): `riem` (band en riem over een ingestopt bovenstuk), `kraag-achter` (capuchon en kraag
     achter de nek), `benen-ver` (bloot ver been onder rok of korte broek), `romp` (blote romp opzij en achter). */
  const Z_EXTRA = {
    voor: { 'kraag-achter': 16, 'benen-ver': 25, riem: 55 },
    zij: { 'kraag-achter': 16, 'benen-ver': 11, romp: 34, riem: 55 },
    achter: { 'kraag-achter': 79, 'benen-ver': 25, romp: 34, riem: 55 },
  };
  // Tabel zonder tekenlijst (alleen voor tests): de lagen van M3-04 die de kleding gebruikt.
  const Z_LOS = {
    voor: { grond: 0, 'hoed-achter': 10, 'haar-achter': 15, 'armen-ver': 20, 'mouwen-ver': 21, 'jasmouwen-ver': 22, 'handen-ver': 23, 'broek-ver': 27,
      benen: 30, romp: 34, schoenen: 40, broek: 44, nek: 50, bovenlijf: 54, armen: 56, mouwen: 60, jas: 66, jasmouwen: 68, handen: 72, hoofd: 80, kraag: 86,
      'haar-voor': 92, hoofddeksel: 98 },
    zij: { grond: 0, 'armen-ver': 4, 'mouwen-ver': 5, 'jasmouwen-ver': 6, 'handen-ver': 7, 'broek-ver': 12, 'haar-achter': 15, 'hoed-achter': 16,
      benen: 30, schoenen: 40, broek: 44, nek: 50, bovenlijf: 54, jas: 62, kraag: 64, armen: 70, mouwen: 71, jasmouwen: 72, handen: 74, hoofd: 80,
      'haar-voor': 92, hoofddeksel: 98 },
    achter: { grond: 0, 'armen-ver': 20, 'mouwen-ver': 21, 'jasmouwen-ver': 22, 'broek-ver': 27, benen: 30, schoenen: 40, broek: 44, nek: 50,
      bovenlijf: 54, armen: 56, mouwen: 60, jas: 66, jasmouwen: 68, handen: 72, kraag: 78, hoofd: 80, 'haar-voor': 90, 'haar-achter': 91,
      'hoed-achter': 96, hoofddeksel: 98 },
  };
  function zTabel(kant, basis) {
    const b = basis && basis[kant] ? basis[kant] : Z_LOS[kant] || Z_LOS.voor;
    return Object.assign({}, b, Z_EXTRA[kant] || {});
  }
  const Z = { voor: zTabel('voor'), zij: zTabel('zij'), achter: zTabel('achter') };

  /* ---------------------------------------------------------------- ankers ---- */
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; }

  // Kader zoals de tekenlijst van M1-17 het rekent (alleen voor de afleiding hieronder en voor tests zonder nieuw lichaam).
  function kader(spec, M) {
    const m = spec.maten, pu = m.punten, z = m.zone, cx = 110;
    const Y = (h) => 386 - h / M.SKELET.eenheid;
    const fig = spec.lijf.figuur, hd = spec.lijf.houding;
    const k = {
      cx, fig, houding: hd, vloer: 386, s: m.s, yKruin: Y(pu.kruin), yKin: Y(pu.kin), yNek: Y(pu.nekbasis), yS: Y(pu.schouder),
      yE: Y(pu.elleboog), yW: Y(pu.pols), yH: Y(pu.heup), yKr: Y(pu.kruis), yKn: Y(pu.knie), yEn: Y(pu.enkel),
      SW: M.SKELET.breedte2D.schouder * z.schouder, CW: M.SKELET.breedte2D.borst * z.borst, WW: M.SKELET.breedte2D.taille * z.taille,
      HW: M.SKELET.breedte2D.heup * z.heup, LW: z.ledematen, B: M.SKELET.breedte2D.hoofd * m.hoofdBreedte,
      borst: fig === 'v' ? 1 : fig === 'n' ? 0.45 : 0, zone: z,
    };
    k.NW = (fig === 'v' ? 6.6 : fig === 'n' ? 7.2 : 7.9) * (0.82 + 0.18 * z.borst);
    const gew = (hash(spec.persoon) & 1) ? 1 : -1, rad = Math.PI / 180;
    const P = hd === 'recht' ? { hx: 0, aH: 0, aS: 0, shS: 0, rot: 0 } : hd === 'breed' ? { hx: 0, aH: 0, aS: 0, shS: 0, rot: 1.2 * rad * gew }
      : { hx: gew * 4, aH: -gew * 4.2 * rad, aS: gew * 2.8 * rad, shS: -gew * 1.6, rot: -gew * 3 * rad };
    Object.assign(k, P, { gew });
    k.warp = (x, y) => {
      const t = y <= k.yS ? 0 : y >= k.yH ? 1 : (y - k.yS) / (k.yH - k.yS);
      const a = lerp(P.aS, P.aH, t), sh = lerp(P.shS, P.hx, t);
      return [x + sh, y + (x - cx) * Math.tan(a)];
    };
    const hc = (k.yKruin + k.yKin) / 2, piv = k.yNek - hc, NB = k.warp(cx, k.yNek), cr = Math.cos(P.rot), sr = Math.sin(P.rot);
    k.H = (x, y) => { const dy = y - piv; return [NB[0] + x * cr - dy * sr, NB[1] + x * sr + dy * cr]; };
    k.hoofdMidden = k.H(0, 0);
    const ank = hd === 'recht' ? [[cx - 10, k.yEn], [cx + 10, k.yEn]] : hd === 'breed' ? [[cx - 20, k.yEn], [cx + 20, k.yEn]] : null;
    k.been = {};
    for (const sg of [-1, 1]) {
      const heup = k.warp(cx + sg * k.HW * 0.47, k.yH + 7);
      const vrij = hd === 'los' && sg === -gew, stand = hd === 'los' && sg === gew;
      const enkel = ank ? ank[sg < 0 ? 0 : 1] : stand ? [cx + gew * 6 + k.hx * 0.4, k.yEn] : [cx - gew * 18, k.yEn + 1.6];
      const knie = lerpP(heup, enkel, (k.yKn - heup[1]) / (enkel[1] - heup[1]));
      if (vrij) { knie[0] += gew * 5; knie[1] += 2.2; }
      if (stand) knie[0] -= gew * 0.6;
      if (hd === 'breed') knie[0] -= sg * 1.5;
      k.been[sg] = { heup, knie, enkel, vrij, stand, sg };
    }
    k.arm = {};
    for (const sg of [-1, 1]) {
      const rust = [cx + sg * (k.SW - 9), k.yS + 6.5];
      const sh = k.warp(rust[0], rust[1]), dyS = sh[1] - rust[1];
      const vrij = hd === 'los' && sg === -gew;
      const uit = hd === 'breed' ? 11 : hd === 'recht' ? 3.5 : vrij ? 9 : 7;
      const elb = [sh[0] + sg * uit, k.yE + dyS + (vrij ? -1.5 : 0)];
      const pols = [elb[0] - sg * (vrij ? 5 : 3) + (hd === 'breed' ? sg * 1.5 : 0), k.yW + dyS - (vrij ? 6 : 1.5)];
      k.arm[sg] = { sh, elb, pols, vrij, sg };
    }
    return k;
  }

  // Rompladder (halve breedte, hoogte) uit het kader van M1-17.
  function ladderVoor(k) {
    return [
      ['nek', k.NW + 0.4, k.yNek - 1], ['trap', k.SW * 0.7, k.yS - 1.6], ['schouder', k.SW - 3, k.yS + 1.8], ['oksel', k.SW + 0.4, k.yS + 11],
      ['borst', k.CW + 1.2, k.yS + 25], ['onderborst', k.CW, k.yS + 36], ['taille', k.WW, k.yH - 27], ['heup', k.HW, k.yH - 4],
    ];
  }
  function basis(k, kant) {
    const z = k.zone || { schouder: 1, borst: 1, taille: 1, heup: 1, ledematen: 1 };
    return { kant, cx: k.cx, vloer: k.vloer, s: k.s, fig: k.fig, borst: k.borst, lw: k.LW, zone: z, gew: k.gew, houding: k.houding };
  }
  function ankersVoor(k) {
    const A = basis(k, 'voor'), w = k.warp;
    A.romp = ladderVoor(k).map(([n, x, y]) => ({ n, l: w(k.cx - x, y), r: w(k.cx + x, y) }));
    A.hals = w(k.cx, k.yNek + 3);
    A.kruis = w(k.cx, k.yKr + 1);
    A.arm = {}; A.been = {};
    for (const sg of [-1, 1]) {
      const a = k.arm[sg], b = k.been[sg];
      A.arm[sg] = { sg, sh: a.sh.slice(), elb: a.elb.slice(), pols: a.pols.slice(), vrij: a.vrij, ver: false };
      A.been[sg] = { sg, heup: b.heup.slice(), knie: b.knie.slice(), enkel: b.enkel.slice(), vrij: b.vrij, stand: b.stand, ver: false };
    }
    A.hoofd = { c: k.H(0, 0), rx: k.B + 1, ry: 26, kin: k.H(0, 26), kruin: k.H(0, -26) };
    return A;
  }
  // Achter: het vooraanzicht gespiegeld; het licht blijft linksboven, dus de tekenaar hoeft niets om te keren.
  function ankersAchter(k) {
    const V = ankersVoor(k), cx = k.cx, sp = (p) => [2 * cx - p[0], p[1]];
    const A = basis(k, 'achter');
    A.gew = -V.gew;
    A.romp = V.romp.map((r) => ({ n: r.n, l: sp(r.r), r: sp(r.l) }));
    A.hals = sp(k.warp(k.cx, k.yNek - 2.5));
    A.kruis = sp(V.kruis);
    A.arm = {}; A.been = {};
    for (const sg of [-1, 1]) {
      const a = V.arm[-sg], b = V.been[-sg];
      A.arm[sg] = { sg, sh: sp(a.sh), elb: sp(a.elb), pols: sp(a.pols), vrij: a.vrij, ver: false };
      A.been[sg] = { sg, heup: sp(b.heup), knie: sp(b.knie), enkel: sp(b.enkel), vrij: b.vrij, stand: b.stand, ver: false };
    }
    A.hoofd = { c: sp(V.hoofd.c), rx: V.hoofd.rx, ry: V.hoofd.ry, kin: sp(V.hoofd.kin), kruin: sp(V.hoofd.kruin) };
    return A;
  }
  // Zij (kijkt naar rechts): rug links, buik rechts; diepte per zone uit het skelet (diepte = 1 + (b − 1) × 0,8).
  function ankersZij(k) {
    const A = basis(k, 'zij'), cx = k.cx, z = A.zone, d = (b) => 1 + (b - 1) * 0.8;
    const v = k.fig === 'v' ? 1 : k.fig === 'n' ? 0.5 : 0;
    const L = [
      ['nek', -8.5, 8, k.yNek - 1, z.borst], ['trap', -12, 11, k.yS - 1.6, z.schouder], ['schouder', -15, 14, k.yS + 1.8, z.schouder],
      ['oksel', -16.5, 19.5 + v * 2, k.yS + 11, z.borst], ['borst', -16.5, 22 + v * 5, k.yS + 25, z.borst],
      ['onderborst', -15.5, 19 + v * 1.5, k.yS + 36, z.borst], ['taille', -13.5 - v, 16.5 - v * 2.5, k.yH - 27, z.taille],
      ['heup', -19 - v * 3, 16 - v, k.yH - 4, z.heup],
    ];
    A.romp = L.map(([n, a, b, y, f]) => ({ n, l: [cx + a * d(f), y], r: [cx + b * d(f), y] }));
    A.hals = [cx + 7.5 * d(z.borst), k.yNek + 3];
    A.kruis = [cx + 2, k.yKr + 1];
    const lw = k.LW;
    A.arm = {
      1: { sg: 1, sh: [cx - 1, k.yS + 6], elb: [cx - 4.5, k.yE], pols: [cx + 1.5, k.yW - 1], ver: false },
      '-1': { sg: -1, sh: [cx + 1.5, k.yS + 5], elb: [cx - 0.5, k.yE - 1], pols: [cx + 5, k.yW - 2.5], ver: true },
    };
    const vrij = k.houding === 'los';
    A.been = {
      1: { sg: 1, heup: [cx + 0.5, k.yH + 7], knie: [cx + 3 * lw, k.yKn], enkel: [cx - 1, k.yEn], ver: false, stand: true },
      '-1': { sg: -1, heup: [cx - 1, k.yH + 6], knie: vrij ? [cx + 6.5, k.yKn - 1.5] : [cx + 2, k.yKn], enkel: vrij ? [cx + 3.5, k.yEn + 0.6] : [cx - 2.5, k.yEn], ver: true, vrij },
    };
    const hc = (k.yKruin + k.yKin) / 2;
    A.hoofd = { c: [cx + 3, hc], rx: 19, ry: 26, kin: [cx + 12, k.yKin], kruin: [cx + 1, k.yKruin] };
    return A;
  }
  function ankersUitKader(k, kant) {
    return kant === 'zij' ? ankersZij(k) : kant === 'achter' ? ankersAchter(k) : ankersVoor(k);
  }
  // Uit het kader van de tekenlijst van M3-04 (k.anker, k.warp, k.romp, k.H). Het kader geldt voor één aanzicht (k.kant).
  function ankersUitAnker(k) {
    const kant = k.kant || 'voor', cx = k.cx, w = k.warp, zij = kant === 'zij';
    const A = { kant, cx, vloer: k.vloer, s: k.s, fig: k.fig, borst: k.borst, buik: k.buik || 0, lw: k.LW, armL: k.armL, beenL: k.beenL,
      zone: k.zone, gew: kant === 'achter' ? -k.gew : k.gew, houding: k.houding, HW: k.HW, nieuw: true };
    const hem = k.yH + 12, R = k.romp(0, hem);
    const NAMEN = ['nek', 'trap', 'schouder', 'oksel', 'borst', 'onderborst', 'taille', 'heup'];
    if (!zij) {
      const rij = [[k.NW + 0.6, k.yNek - 1], R[2], R[3], R[4], R[5], R[6], R[8], R[9]];
      A.romp = rij.map((p, i) => ({ n: NAMEN[i], l: w(cx - p[0], p[1]), r: w(cx + p[0], p[1]) }));
      A.hals = w(cx, kant === 'voor' ? k.yNek + 3 : k.yNek - 2.5);
      A.kruis = w(cx, k.yKr + 1);
    } else {
      // rompprofiel opzij: [y, voorkant, achterkant]; tussenliggende hoogtes lineair
      const at = (y) => {
        for (let i = 0; i < R.length - 1; i++) if (y <= R[i + 1][0]) { const t = Math.max(0, Math.min(1, (y - R[i][0]) / (R[i + 1][0] - R[i][0]))); return [lerp(R[i][1], R[i + 1][1], t), lerp(R[i][2], R[i + 1][2], t)]; }
        const e = R[R.length - 1]; return [e[1], e[2]];
      };
      const ys = [k.yNek - 1, R[1][0], R[2][0], k.yS + 11, R[3][0], R[4][0], R[5][0], R[6][0]];
      A.romp = ys.map((y, i) => { const [v, a] = at(y); return { n: NAMEN[i], l: w(cx + a, y), r: w(cx + v, y) }; });
      A.hals = w(cx + at(k.yNek + 3)[0] - 1.2, k.yNek + 3);
      A.kruis = w(cx + 2, k.yKr + 1);
    }
    const an = k.anker, zv = (sg) => (kant === 'achter' ? -sg : sg), xy = (p) => [p[0], p[1]];
    A.arm = {}; A.been = {};
    for (const sg of [-1, 1]) {
      const z = zv(sg) === 1 ? 'l' : 'r';
      A.arm[sg] = { sg, sh: xy(an.schouder[z]), elb: xy(an.elleboog[z]), pols: xy(an.pols[z]), d: an.pols[z][2] || 0, ver: zij && sg === -1 };
      A.been[sg] = { sg, heup: xy(an.heup[z]), knie: xy(an.knie[z]), enkel: xy(an.enkel[z]), d: an.knie[z][2] || 0, ver: zij && sg === -1 };
    }
    // standbeen: de enkel het dichtst onder de heup
    const afw = (b) => Math.abs(b.enkel[0] - b.heup[0]);
    const st = afw(A.been[-1]) < afw(A.been[1]) ? -1 : 1;
    A.been[st].stand = true; A.been[-st].vrij = afw(A.been[-st]) > 8;
    A.hoofd = { c: k.hoofdMidden, rx: zij ? 19 : k.B + 1, ry: 26, kin: k.H(0, 26), kruin: k.H(0, -26) };
    return A;
  }
  function ankers(k, kant) {
    if (k && k.anker && k.romp) return ankersUitAnker(k);
    kant = kant === 'zij' || kant === 'achter' ? kant : 'voor';
    if (k && k.ankers) { const a = typeof k.ankers === 'function' ? k.ankers(kant) : k.ankers[kant]; if (a) return a; }
    return ankersUitKader(k, kant);
  }

  /* ---------------------------------------------------------------- alles van een spec ----
     Wat de tekenlijst per persoon aanroept: elk zichtbaar stuk in de volgorde van de plekken (bovenlijf vóór jas, zodat de
     kraag van het overhemd onder die van de jas komt). Geeft de stukken terug die geen snit hadden (voor de basiskleding). */
  function tekenAlles(V, k, spec, c) {
    const kant = c.kant || 'voor', A = ankers(k, kant), rest = [];
    const ctx = Object.assign({ stukken: spec.stukken || [] }, c, { kant });
    for (const st of spec.stukken || []) {
      if (st.bedekt) continue;
      if (!teken(V, A, st, ctx)) rest.push(st);
    }
    return rest;
  }

  // Een eenvoudige verzamelaar met dezelfde vormen als die van de tekenlijst (voor tests en het contactvel).
  function verzamel(kant, lod, zBasis) {
    const Zk = zTabel(kant, zBasis);
    const V = { items: [], lod, kant };
    V.zet = (laag, it, deel) => {
      it.laag = laag; if (deel) it.deel = deel;
      if (it.t === 'v' && lod === 0) { it.hx = 0; it.hy = 0; it.rw = 0; it.gl = false; }
      it.z = Zk[laag] != null ? Zk[laag] : NaN; V.items.push(it); return it;
    };
    V.vorm = (laag, d, kl, o) => {
      o = o || {};
      const it = { t: 'v', d, k: kl, sx: o.sx != null ? o.sx : 4, sy: o.sy != null ? o.sy : 1.5, hx: lod === 0 ? 0 : (o.hx != null ? o.hx : 1.3),
        hy: lod === 0 ? 0 : (o.hy != null ? o.hy : 0.9), rw: lod === 0 ? 0 : (o.rw != null ? o.rw : 1.2), lw: o.lw != null ? o.lw : (lod === 0 ? 1.6 : 1.5), gl: o.gl !== false && lod > 0 };
      if (o.lc) it.lc = o.lc;
      if (o.lijnD != null) it.lijnD = o.lijnD;
      if (o.in && o.in.length) it.in = o.in.filter(Boolean);
      return V.zet(laag, it, o.deel);
    };
    V.vlak = (laag, d, c, a, deel) => V.zet(laag, { t: 'f', d, c, a: a == null ? 1 : a }, deel);
    V.lijn = (laag, d, c, w, a, deel, extra) => V.zet(laag, Object.assign({ t: 's', d, c, w, a: a == null ? 1 : a }, extra || {}), deel);
    return V;
  }

  const Snit = { zet, familie, teken, tekenAlles, verzamel, ankers, ankersUitKader, ankersUitAnker, kader, Z, Z_EXTRA, zTabel, FAMILIES, PER_SNIT, laad };
  if (NODE) module.exports = Snit;
  else { const P = (wortel.OW = wortel.OW || {}).Persoon = wortel.OW.Persoon || {}; P.Snit = Object.assign(P.Snit || {}, Snit); }
}(typeof globalThis !== 'undefined' ? globalThis : this));
