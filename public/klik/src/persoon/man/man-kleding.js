/* De man: het register van snitten, de bouwstenen voor een kledingstuk, en drie voorbeeldoutfits (PC5, 18 december).
 * De volledige beschrijving staat in docs/revamp/bouw/overleg/personage.md ("PC5: het register").
 *
 *   OW.Man.snit(naam, def)    meldt een snit aan. naam = een stuk-id uit de catalogus ('bomber') of een snitnaam ('jack');
 *                             een id gaat voor een snitnaam. Een latere aanmelding vervangt een eerdere (de kleermakers laden
 *                             na dit bestand, dus hun snit wint van het voorbeeld hier).
 *   def = { plek, laag?, voor(ctx, m, stuk), zij(ctx, m, stuk), achter?(ctx, m, stuk),
 *           arm?(ctx, m, stuk, s), been?(ctx, m, stuk, s), eerst?(ctx, m, stuk) }
 *     voor/zij/achter  de romp van het stuk in dat aanzicht (achter ontbreekt: dan voor met m.kant === 'achter')
 *     arm              één mouw (s = +1 of −1; van voren +1 = rechts op het scherm = zijn links; van opzij +1 = de nabije arm)
 *     been             één pijp of schoen (s zoals bij arm)
 *     eerst            wat achter de nek valt (capuchon, binnenkant van een open jas tussen de benen)
 *   OW.Man.snitVan(stuk)     → { naam, def, echt } : de snit die dit stuk tekent (echt = false: het dichtstbijzijnde stuk van
 *                             dezelfde plek en laag (straat/midden/top) tekent in zijn plaats, in de kleur van dit stuk)
 *   OW.Man.LAAG[plek]        standaard tekenvolgorde (lager = eerder)
 *   OW.Man.OUTFITS[naam]     de drie voorbeeldoutfits als lijst van {plek, id, snit, c}
 *   OW.Man.kleding           bouwstenen: rompPad, mouwPad, pijpPad, rompZijPad, pijpZijPad, buis, buitenOmtrek, schoen,
 *                             schoenZij, plooienMouw, plooienBroek, metGat, stof
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const { mix, donker, licht, verzadig, tonen, glad, ellips, lijnPad, zachtVlak, zachtLijn, omtrek, lijn, vlak, vorm } = Man.k;
  const R = (s) => (s > 0 ? 'l' : 'r');     // s = +1: zijn linkerkant (van voren rechts op het scherm, van opzij de nabije)

  /* ================================================================ register ==== */
  // Tekenvolgorde per plek. Binnen een fase (been, eerst, romp, arm, hoofd) tekent de man op volgorde van laag.
  const LAAG = {
    schoenen: 10, broek: 20, riem: 26, bovenlijf: 30, nek: 36, jas: 40, overjas: 50, tas: 60,
    handen: 80, pols: 84, ring: 88,
    oor: 102, mond: 104, gezicht: 110, hoofd: 120,
  };
  const FASE = {       // in welke fase de man `voor`/`zij` van een stuk aanroept
    schoenen: 'been', broek: 'been',
    oor: 'hoofd', mond: 'hoofd', gezicht: 'hoofd', hoofd: 'hoofd',
    handen: 'hand', pols: 'hand', ring: 'hand',
  };
  const SNITTEN = Object.create(null);
  function snit(naam, def) {
    if (!naam || !def || !def.plek) throw new Error('Man.snit: naam en def.plek zijn verplicht');
    SNITTEN[naam] = Object.assign({ naam, laag: LAAG[def.plek] != null ? LAAG[def.plek] : 50 }, def);
    TIER.delete(naam);
    return SNITTEN[naam];
  }

  // laag van een stuk (straat, midden, top) uit de catalogus
  const LAGEN = ['straat', 'midden', 'top'];
  const TIER = new Map();
  function catalogus() { return (wortel.OW && wortel.OW.Catalogus) || null; }
  function tierVanStuk(stuk) {
    if (stuk.laag && LAGEN.includes(stuk.laag)) return stuk.laag;
    const C = catalogus(), s = C && C.ALLE_PER_ID ? C.ALLE_PER_ID[stuk.id] : null;
    if (s && s.laag) return s.laag;
    const z = stuk.zeldzaamheid;
    return z === 'Z' ? 'midden' : z === 'E' || z === 'L' ? 'top' : 'straat';
  }
  function tierVanSnit(naam, def) {
    if (def.tier) return def.tier;
    if (TIER.has(naam)) return TIER.get(naam);
    const C = catalogus();
    let t = 'straat';
    if (C && C.ALLE_PER_ID) {
      if (C.ALLE_PER_ID[naam]) t = C.ALLE_PER_ID[naam].laag || t;
      else { const s = (C.ALLE || []).find((x) => x.snit === naam && x.plek === def.plek); if (s && s.laag) t = s.laag; }
    }
    TIER.set(naam, t);
    return t;
  }
  // De snit van een stuk: eerst het id, dan de snitnaam, dan het dichtstbijzijnde getekende stuk op dezelfde plek.
  function snitVan(stuk) {
    if (!stuk) return null;
    if (stuk.id && SNITTEN[stuk.id] && SNITTEN[stuk.id].plek === stuk.plek) return { naam: stuk.id, def: SNITTEN[stuk.id], echt: true };
    if (stuk.snit && SNITTEN[stuk.snit] && SNITTEN[stuk.snit].plek === stuk.plek) return { naam: stuk.snit, def: SNITTEN[stuk.snit], echt: true };
    const t = LAGEN.indexOf(tierVanStuk(stuk));
    let best = null, bs = Infinity;
    for (const naam of Object.keys(SNITTEN)) {
      const d = SNITTEN[naam];
      if (d.plek !== stuk.plek || d.geenInval) continue;
      const score = Math.abs(LAGEN.indexOf(tierVanSnit(naam, d)) - t) * 10 + (d.voorbeeld ? 1 : 0);
      if (score < bs) { bs = score; best = naam; }
    }
    return best ? { naam: best, def: SNITTEN[best], echt: false } : null;
  }
  const fase = (plek) => FASE[plek] || 'romp';

  /* ================================================================ stof ==== */
  // De kleur van een stuk uit de catalogus (stuk.c.c), iets gedempt zodat hij in het licht van de man past.
  // mat: 'leer' en 'lak' glanzen, 'metaal' krijgt een harde glans, 'suède' en 'mat' niet.
  function stof(m, stuk, standaard, o) {
    let h = (stuk && stuk.c && stuk.c.c) || standaard || '#2a2c30';
    const mat = (stuk && stuk.mat) || (o && o.mat) || null;
    if (mat !== 'metaal') h = verzadig(mix(h, '#20232a', 0.12), 0.82);
    if (m && m.ver) h = donker(h, 0.3);
    const glans = (o && o.glans != null) ? o.glans : mat === 'leer' || mat === 'lak' ? 1 : mat === 'glans' || mat === 'satijn' ? 0.6 : 0;
    return tonen(h, glans ? { glans } : undefined);
  }

  /* ================================================================ bouwstenen ==== */
  const nrm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  // Een buis langs punten met halve breedtes aan kant A (+n: van boven naar beneden gaand rechts op het scherm) en kant B.
  // o.kopBegin, o.kopEind: hoe ver de afronding voorbij het eerste/laatste punt uitsteekt (0 = recht afgesneden).
  function buisPunten(pts, wa, wb, o) {
    o = o || {};
    const n = pts.length, A = [], B = [];
    const dirs = [];
    for (let i = 0; i < n - 1; i++) dirs.push(nrm(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
    for (let i = 0; i < n; i++) {
      const d0 = dirs[Math.max(0, i - 1)], d1 = dirs[Math.min(n - 2, i)];
      const d = nrm(d0[0] + d1[0], d0[1] + d1[1]);
      const nx = d[1], ny = -d[0];                 // (0,1) → (1,0)
      A.push([pts[i][0] - nx * -wa[i], pts[i][1] - ny * -wa[i]]);
      B.push([pts[i][0] - nx * wb[i], pts[i][1] - ny * wb[i]]);
    }
    const dE = dirs[n - 2], dB = dirs[0];
    const eind = o.kopEind ? [[pts[n - 1][0] + dE[0] * o.kopEind, pts[n - 1][1] + dE[1] * o.kopEind]] : [];
    const begin = o.kopBegin ? [[pts[0][0] - dB[0] * o.kopBegin, pts[0][1] - dB[1] * o.kopBegin]] : [];
    if (!o.kopEind) { A[n - 1].push(1); B[n - 1].push(1); }
    if (!o.kopBegin && !o.open) { A[0].push(1); B[0].push(1); }
    return { A, B, eind, begin, dE, dB };
  }
  function buis(pts, wa, wb, o) {
    const b = buisPunten(pts, wa, wb, o);
    return glad(b.A.concat(b.eind, b.B.slice().reverse(), b.begin), false, 1);
  }

  // Romp van een bovenstuk van voren: van de halsrand over de schouders naar de zoom. Geeft een gesloten pad.
  // o: e (ruimte), zoom (y van de zoom), zoomB (halve breedte zoom), hals (halve breedte halsrand), halsY, val (zijnaad), zoomMidden
  function rompPad(a, o) {
    const b = a.b, e = o.e || 0, sy = a.schouder.l[1];
    const zoomY = o.zoom, zoomB = o.zoomB != null ? o.zoomB : b.heup + e;
    const nk = o.hals != null ? o.hals : b.nek + 3;
    // van de hals een aflopende lijn over de monnikskapspier, dan een ronde deltaspier die in de bovenarm overgaat
    const half = [
      [nk, o.halsY || 112], [b.nek + 14, (o.halsY || 112) + 9], [b.nek + 34, sy - 9], [b.schouder - 20 + e * 0.4, sy - 1],
      [b.schouder - 6 + e * 0.7, sy + 8], [b.schouder + e * 0.8, sy + 26], [b.borst + e + 2, a.oksel.l[1] - 1], [b.borst + e, a.oksel.l[1] + 44]].concat(o.val || [[b.taille + e + 1.5, a.taille[1] - 2]], [[zoomB, zoomY - 4], [zoomB - 1, zoomY, 1]]);
    const pts = half.concat([[0, zoomY + (o.zoomMidden || 0)]], half.slice().reverse().map((q) => [-q[0], q[1], q[2]]));
    if (o.halsMidden != null) pts.push([0, o.halsMidden]);
    return glad(pts, false, 1);
  }
  // Romp van opzij (hij kijkt naar links: voor = kleinere x). Zelfde opties; zoomVoor/zoomAchter: x van de zoom.
  function rompZijPad(a, L, o) {
    const e = o.e || 0, z = o.zoom, bk = L.buik, v = L.val;
    const voor = o.zoomVoor != null ? o.zoomVoor : -38 - e - bk * 10;
    return glad([
      [o.halsX || -14, o.halsY || 118], [-30 - e, 138], [-44 - e - bk, 170], [-49 - e - bk * 2, 204], [-44 - e - bk * 6, 250], [-38 - e - bk * 12, 318],
      [voor, z - 2], [voor + 1, z, 1], [(o.zoomAchter || 40 + e), z, 1],
      [38 + e, z - 30], [32 + e, 320], [38 + e + v * 0.4, 262], [45 + e + v, 200], [42 + e + v * 1.2, 154], [30 + v, 126], [22 + v * 0.5, o.halsY || 116],
    ], false, 1);
  }

  // Mouw van schouderkop tot pols, langs de arm in elke houding. s = ±1. o.e ruimte, o.lang (voorbij de pols), o.wijd (onderarm)
  function mouwPad(a, s, o) {
    o = o || {};
    const b = a.b, e = o.e || 0, S = a.schouder[R(s)], E = a.elleboog[R(s)], W = a.pols[R(s)];
    const zij = a.kant === 'zij';
    const d = nrm(W[0] - E[0], W[1] - E[1]);
    const lang = o.lang || 0, Wx = [W[0] + d[0] * lang, W[1] + d[1] * lang];
    const u = nrm(E[0] - S[0], E[1] - S[1]);
    // de deltaspier: een koepel vanaf iets boven het schoudergewricht, op zijn breedst een handbreedte lager
    const T = [S[0] - u[0] * 8, S[1] - u[1] * 8], D = [S[0] + u[0] * 22, S[1] + u[1] * 22];
    const M = [S[0] + (E[0] - S[0]) * 0.5, S[1] + (E[1] - S[1]) * 0.5];
    const wijd = o.wijd || 0;
    // buiten en binnen van de arm (van voren: buiten = weg van het lijf; van opzij: A = achter, B = voor)
    const buiten = [b.bovenarm * 0.55 + e * 0.6, b.bovenarm + 1.5 + e * 0.9, b.bovenarm - 0.5 + e, b.onderarm + 1.5 + e, b.pols + 1.5 + e * 0.8 + wijd];
    const binnen = [b.bovenarm * 0.45 + e * 0.4, b.bovenarm - 3 + e * 0.6, b.bovenarm - 2 + e, b.onderarm + e, b.pols + 1 + e * 0.8 + wijd];
    const pts = [T, D, M, E, Wx];
    let wa, wb;
    if (zij) { wa = [b.bovenarm * 0.6 + e, b.bovenarm + 3 + e, b.bovenarm + 1 + e, b.onderarm + 2 + e, b.pols + 2 + e * 0.8 + wijd]; wb = [b.bovenarm * 0.5 + e, b.bovenarm + 1 + e, b.bovenarm - 1 + e, b.onderarm + 1 + e, b.pols + 2 + e * 0.8 + wijd]; }
    else if (s > 0) { wa = buiten; wb = binnen; } else { wa = binnen; wb = buiten; }
    return buis(pts, wa, wb, { kopBegin: 3 + e * 0.3 });
  }

  // Broekspijp van heup tot enkel, langs het been. s = ±1. o.e ruimte, o.zoom (y van de zoom in rust), o.top (y tailleband)
  function pijpPad(a, s, o) {
    o = o || {};
    const b = a.b, e = o.e || 0, H = a.heup[R(s)], K = a.knie[R(s)], A = a.enkel[R(s)];
    const lang = (o.zoom || 728) - (a.rust ? a.rust.enkel.l[1] : 718);
    const d = nrm(A[0] - K[0], A[1] - K[1]);
    const Z = [A[0] + d[0] * lang, A[1] + d[1] * lang];
    const D = [H[0] + (K[0] - H[0]) * 0.4, H[1] + (K[1] - H[1]) * 0.4];
    const top = o.top || a.taille[1] + 8;
    const hx = Math.abs(H[0]);
    const buiten = [b.heup + e - hx, b.dij - 6 + e, 25 + e, 19 + e * 1.2];
    const binnen = [hx - 1, 25 + e * 0.6, 23 + e * 0.6, 18 + e * 1.2];
    const wa = s > 0 ? buiten : binnen, wb = s > 0 ? binnen : buiten;
    const bp = buisPunten([H, D, K, Z], wa, wb, {});
    const x = (v) => v * s;
    const buitenZ = s > 0 ? bp.A : bp.B, binnenZ = s > 0 ? bp.B : bp.A;
    const pts = [[x(0), top, 1], [x(b.taille + e), top]].concat(buitenZ.slice(0, 1).map((q) => [q[0], Math.max(q[1], top + 20)]), buitenZ.slice(1),
      binnenZ.slice().reverse().slice(0, -1), [[x(6), a.kruis[1] + 18], [x(0.6), a.kruis[1] + 2, 1]]);
    return glad(pts, false, 1);
  }
  // Pijp van opzij langs het been (s: +1 nabij, −1 ver). Voor = −x.
  function pijpZijPad(a, s, o) {
    o = o || {};
    const e = o.e || 0, H = a.heup[R(s)], K = a.knie[R(s)], A = a.enkel[R(s)];
    const lang = (o.zoom || 728) - (a.rust ? a.rust.enkel.l[1] : 718);
    const d = nrm(A[0] - K[0], A[1] - K[1]);
    const Z = [A[0] + d[0] * lang, A[1] + d[1] * lang];
    const D = [H[0] + (K[0] - H[0]) * 0.42, H[1] + (K[1] - H[1]) * 0.42];
    const C = [K[0] + (A[0] - K[0]) * 0.4, K[1] + (A[1] - K[1]) * 0.4];
    const L = a.L || {}, bk = L.buik || 0;
    // A = achter (zitvlak, kuit), B = voor (dij, knie, scheen)
    const wa = [40 + e + bk * 2, 30 + e, 20 + e, 22 + e, 13 + e * 1.3];
    const wb = [36 + e + bk * 3, 33 + e, 22 + e, 19 + e, 16 + e * 1.3];
    const bp = buisPunten([H, D, K, C, Z], wa, wb, {});
    const top = o.top || 350;
    return glad([[-34 - e - bk * 4, top, 1]].concat(bp.B.slice(0, 1).map((q) => [q[0], Math.max(q[1], top + 20)]), bp.B.slice(1), bp.A.slice().reverse(), [[40 + e, top, 1]]), false, 1);
  }

  // Omtrek van een open jas zonder de lijn over de opening (hals en voorkant).
  function buitenOmtrek(ctx, p, open, kleur) {
    const r = new Path2D(); r.rect(-800, -400, 1600, 1600); r.addPath(open);
    ctx.save(); ctx.clip(r, 'evenodd'); omtrek(ctx, p, kleur, 1.2, 0.85); ctx.restore();
  }
  // Een vorm met een gat (evenodd): open jas, revers
  function metGat(p, gat) { const q = new Path2D(); q.addPath(p); q.addPath(gat); return q; }

  /* ================================================================ schoenen ==== */
  // Van voren: aan het anker zool (in elke houding: de voet tilt mee). soort sneaker | laars | net | grof
  function schoen(ctx, m, s, soort, t0) {
    const a = m.a, Z = a.zool[R(s)], x0 = Z[0], y = Z[1];
    const x = (v) => x0 + (v > 0 ? v * 1.3 : v * 1.12) * s;
    const kern = s > 0 ? 0.6 : 0.8;
    if (soort === 'sneaker' || soort === 'grof') {
      const grof = soort === 'grof' ? 1.3 : 1;
      const zool = glad([[x(-15), y - 9 * grof], [x(19), y - 9 * grof], [x(21.5), y - 3], [x(19), y + 0.5, 1], [x(-14), y + 0.5, 1], [x(-16.5), y - 4]], false, 1);
      const boven = glad([[x(-13), y - 30], [x(10), y - 31], [x(16.5), y - 21], [x(20), y - 10], [x(18), y - 7], [x(-15), y - 7], [x(-15.4), y - 18]], false, 1);
      vorm(ctx, boven, t0, { kern, rand: 1.4, binnen: (g, t) => {
        zachtLijn(g, lijnPad([[x(-6), y - 27], [x(4), y - 24], [x(10), y - 19]]), t.l, 0.35, 1.2, 0.8);
        for (let i = 0; i < 3; i++) zachtLijn(g, lijnPad([[x(-7 + i * 3.4), y - 26 + i * 2], [x(-1 + i * 3.4), y - 24 + i * 2]]), mix(t.b, '#8b8780', 0.6), 0.5, 0.9, 0.3);
        zachtLijn(g, lijnPad([[x(-14), y - 12], [x(18), y - 12]]), t.d, 0.35, 0.8, 0.3);
      } });
      vorm(ctx, zool, tonen(mix(t0.b, '#b4afa5', 0.75)), { kern: 0.8, rand: 0, boven: 0.2, onder: 0.35 });
      return;
    }
    if (soort === 'laars') {
      const L = glad([[x(-14), y - 44], [x(12), y - 45], [x(14), y - 26], [x(20), y - 12], [x(21), y - 4], [x(19), y + 0.5, 1], [x(-14), y + 0.5, 1], [x(-16), y - 6], [x(-15.5), y - 26]], false, 1);
      vorm(ctx, L, t0, { kern, rand: 1.6, binnen: (g, t) => {
        zachtVlak(g, ellips(x(4), y - 16, 6, 3.5), mix(t.l, '#ffffff', 0.25), 0.55, 2);
        zachtLijn(g, lijnPad([[x(-15), y - 4.5], [x(20), y - 4.5]]), t.d, 0.8, 1.6, 0.4);
        zachtLijn(g, lijnPad([[x(-13), y - 36], [x(-6), y - 30], [x(-13), y - 24]]), t.d, 0.3, 1, 1);
      } });
      return;
    }
    const N = glad([[x(-12.5), y - 19], [x(8), y - 21], [x(17), y - 12], [x(22), y - 5], [x(20), y + 0.5, 1], [x(-13), y + 0.5, 1], [x(-14.5), y - 8]], false, 1);
    vorm(ctx, N, t0, { kern, rand: 1.4, binnen: (g, t) => {
      zachtVlak(g, ellips(x(9), y - 11, 7, 2.6, 0.2 * s), '#d9d4cc', 0.45, 1.6);
      zachtLijn(g, lijnPad([[x(-13), y - 3], [x(20), y - 3]]), t.d, 0.8, 1.4, 0.4);
    } });
  }
  // Van opzij: in het assenstelsel van de voet (enkel als oorsprong, de voet wijst naar links), gedraaid met de voet mee.
  function schoenZij(ctx, m, s, soort, t0) {
    const a = m.a, A = a.enkel[R(s)], hoek = (a.voetHoek && a.voetHoek[R(s)]) || 0;
    ctx.save(); ctx.translate(A[0], A[1]); ctx.rotate(hoek); ctx.translate(-6, -718);
    const y = 750, x = (v) => v;
    if (soort === 'sneaker' || soort === 'grof') {
      const boven = glad([[x(24), y - 8], [x(23), y - 31], [x(14), y - 35], [x(1), y - 31], [x(-14), y - 23], [x(-36), y - 15], [x(-44), y - 9], [x(-40), y - 6]], false, 1);
      vorm(ctx, boven, t0, { kern: 0.7, rand: 1.2, binnen: (g, t) => {
        for (let i = 0; i < 4; i++) zachtLijn(g, lijnPad([[x(-2 - i * 5), y - 28 + i * 2.6], [x(-6 - i * 5), y - 25 + i * 2.6]]), mix(t.b, '#8b8780', 0.6), 0.55, 0.9, 0.3);
        zachtLijn(g, lijnPad([[x(-30), y - 14], [x(-10), y - 18], [x(14), y - 16]]), t.l, 0.25, 1.4, 1);
      } });
      vorm(ctx, glad([[x(26), y - 10], [x(-42), y - 10], [x(-47), y - 4], [x(-44), y + 0.5, 1], [x(25), y + 0.5, 1]], false, 1), tonen(mix(t0.b, '#b4afa5', m.ver ? 0.45 : 0.75)), { kern: 0.9, rand: 0, boven: 0.25, onder: 0.35 });
    } else if (soort === 'laars') {
      const l = glad([[x(20), y - 4], [x(19), y - 48], [x(-6), y - 48], [x(-8), y - 27], [x(-24), y - 19], [x(-40), y - 12], [x(-46), y - 6], [x(-45), y + 0.5, 1], [x(22), y + 0.5, 1]], false, 1);
      vorm(ctx, l, t0, { kern: 0.7, rand: 1.4, binnen: (g, t) => {
        zachtVlak(g, ellips(x(-26), y - 15, 8, 3), mix(t.l, '#ffffff', 0.25), 0.5, 2);
        zachtLijn(g, lijnPad([[x(-45), y - 4.5], [x(22), y - 4.5]]), t.d, 0.8, 1.6, 0.4);
      } });
    } else {
      const n = glad([[x(20), y - 4], [x(19), y - 21], [x(6), y - 23], [x(-10), y - 19], [x(-32), y - 11], [x(-48), y - 5], [x(-47), y + 0.5, 1], [x(21), y + 0.5, 1]], false, 1);
      vorm(ctx, n, t0, { kern: 0.7, rand: 1.2, binnen: (g) => {
        zachtVlak(g, ellips(x(-32), y - 10, 9, 2.4, 0.2), '#d9d4cc', 0.45, 1.6);
        zachtLijn(g, lijnPad([[x(-47), y - 3], [x(20), y - 3]]), '#000000', 0.6, 1.4, 0.4);
      } });
    }
    ctx.restore();
  }

  /* ================================================================ plooien ==== */
  // Plooien in de elleboog: volgen de richting van de arm (ook als hij gebogen is).
  function plooienMouw(g, a, s, t, sterk) {
    const S = a.schouder[R(s)], E = a.elleboog[R(s)], W = a.pols[R(s)];
    const k = sterk || 1;
    const u = nrm(W[0] - S[0], W[1] - S[1]), n = [u[1], -u[0]];
    const bocht = Math.abs((E[0] - S[0]) * (W[1] - E[1]) - (E[1] - S[1]) * (W[0] - E[0])) / 9000;   // meer plooien als de arm buigt
    const kk = k * (1 + Math.min(1.2, bocht));
    const sz = a.kant === 'zij' ? 1 : s;
    for (const [dl, dn, l, h] of [[-10, -6, 16, 0.5], [-2, -3, 18, 0.35], [8, -8, 14, 0.55]]) {
      const x1 = E[0] + u[0] * dl + n[0] * dn * sz, y1 = E[1] + u[1] * dl + n[1] * dn * sz;
      const dx = (n[0] * Math.cos(h) * sz + u[0] * Math.sin(h)) * l, dy = (n[1] * Math.cos(h) * sz + u[1] * Math.sin(h)) * l;
      zachtLijn(g, lijnPad([[x1, y1], [x1 + dx, y1 + dy]]), t.d, 0.45 * kk, 1.6, 1.4);
      zachtLijn(g, lijnPad([[x1 - u[0] * 2.4, y1 - u[1] * 2.4], [x1 + dx * 0.85 - u[0] * 2.4, y1 + dy * 0.85 - u[1] * 2.4]]), t.l, 0.22 * kk, 1.4, 1.2);
    }
  }
  function plooienBroek(g, a, s, t, ophoping) {
    const K = a.knie[R(s)], A = a.enkel[R(s)];
    for (const [dy, dx] of [[-6, 0], [4, 2]]) zachtLijn(g, lijnPad([[K[0] - 10 * s + dx, K[1] + dy], [K[0] + 3 * s + dx, K[1] + dy + 3], [K[0] + 12 * s, K[1] + dy - 1]]), t.d, 0.3, 1.4, 1.4);
    zachtLijn(g, lijnPad([[6 * s, a.kruis[1] + 8], [16 * s, a.kruis[1] + 20], [22 * s, a.kruis[1] + 26]]), t.d, 0.35, 2, 2);
    for (let i = 0; i < ophoping; i++) {
      const y = A[1] - 2 - i * 9;
      zachtLijn(g, lijnPad([[A[0] - 14 * s, y + 3], [A[0] - 4 * s, y - 1.5], [A[0] + 6 * s, y + 2], [A[0] + 15 * s, y - 2]]), t.d, 0.5, 1.6, 1.2);
      zachtLijn(g, lijnPad([[A[0] - 13 * s, y], [A[0] - 4 * s, y - 4], [A[0] + 6 * s, y - 1]]), t.l, 0.22, 1.4, 1);
    }
  }
  function plooienPijpZij(g, a, s, t, ophoping) {
    const K = a.knie[R(s)], A = a.enkel[R(s)], H = a.heup[R(s)];
    zachtLijn(g, lijnPad([[K[0] - 20, K[1] - 14], [K[0] - 6, K[1] - 6], [K[0] + 8, K[1] - 10]]), t.d, 0.35, 1.6, 1.4);
    zachtLijn(g, lijnPad([[H[0] + 22, H[1] + 30], [H[0] + 8, H[1] + 38], [H[0] - 10, H[1] + 36]]), t.d, 0.35, 1.8, 1.8);
    for (let i = 0; i < ophoping; i++) zachtLijn(g, lijnPad([[A[0] - 22, A[1] + 6 - i * 9], [A[0] - 6, A[1] + 10 - i * 9], [A[0] + 12, A[1] + 4 - i * 9]]), t.d, 0.45, 1.5, 1.2);
  }

  /* ================================================================ de voorbeeldsnitten ==== */
  // Lees: zo is een stuk opgebouwd. Elke snit tekent alleen tegen m.a (ankers in de houding), m.b (halve breedtes) en m.L.
  const kern = (s) => (s > 0 ? 0.6 : 0.8);
  const hals = (m) => (Man.hoofdOud ? Man.hoofdOud(m).nek : m.L.nek);

  // ---- broek: jeans (spijker, donkerjeans) ----
  snit('jeans', { plek: 'broek', voorbeeld: true,
    been(ctx, m, stuk, s) {
      const a = m.a, b = m.b, t0 = stof(m, stuk, '#2e3747'), donkerder = stuk && stuk.id === 'donkerjeans';
      if (m.kant === 'zij') {
        vorm(ctx, pijpZijPad(a, s, { e: 2.5, zoom: donkerder ? 712 : 730 }), t0, { kern: 0.66, rand: m.ver ? 0 : 2, binnen: (g, t) => {
          plooienPijpZij(g, a, s, t, donkerder ? 2 : 3);
          zachtLijn(g, lijnPad([[a.heup.l[0] - 26, 400], [a.knie[R(s)][0] - 20, a.knie[R(s)][1]], [a.enkel[R(s)][0] - 14, a.enkel[R(s)][1]]]), mix(t.l, '#c8a874', 0.4), 0.25, 0.6, 0.2);
        } });
        return;
      }
      const p = pijpPad(a, s, { e: donkerder ? 1 : 2.5, zoom: donkerder ? 712 : 730 });
      vorm(ctx, p, t0, { kern: kern(s), rand: 2, binnen: (g, t) => {
        plooienBroek(g, a, s, t, donkerder ? 2 : 3);
        const K = a.knie[R(s)], A = a.enkel[R(s)];
        zachtLijn(g, lijnPad([[(b.heup + 1.5) * s, a.heup.l[1] + 10], [K[0] + 19.5 * s, K[1]], [A[0] + 15.5 * s, A[1]]]), mix(t.l, '#c8a874', 0.4), 0.3, 0.6, 0.2);
        zachtVlak(g, ellips(K[0] - 4 * s, (a.heup.l[1] + K[1]) / 2, 10, 40), t.l, donkerder ? 0.1 : 0.18, 10);
        if (m.kant !== 'achter') zachtLijn(g, lijnPad([[s * (b.taille - 2), a.taille[1] + 14], [s * (b.taille - 14), a.taille[1] + 34]]), t.d, 0.5, 1.2, 0.5);   // steekzak
        else vlak(g, glad([[s * 14, a.taille[1] + 30], [s * 44, a.taille[1] + 30], [s * 42, a.taille[1] + 62], [s * 16, a.taille[1] + 62]], false, 1), t.d, 0.25);
      } });
    },
  });
  // ---- broek: pantalon (pakbroek) ----
  snit('pantalon', { plek: 'broek', voorbeeld: true,
    been(ctx, m, stuk, s) {
      const a = m.a, t0 = stof(m, stuk, '#23262d');
      if (m.kant === 'zij') {
        vorm(ctx, pijpZijPad(a, s, { e: 1.5, zoom: 736 }), t0, { kern: 0.66, rand: m.ver ? 0 : 1.8, binnen: (g, t) => {
          const K = a.knie[R(s)], A = a.enkel[R(s)];
          zachtLijn(g, lijnPad([[a.heup[R(s)][0] - 30, 410], [K[0] - 20, K[1]], [A[0] - 16, A[1] + 4]]), t.l, 0.3, 1, 0.6);
        } });
        return;
      }
      vorm(ctx, pijpPad(a, s, { e: 1.5, zoom: 736 }), t0, { kern: kern(s), rand: 1.8, binnen: (g, t) => {
        const K = a.knie[R(s)], A = a.enkel[R(s)];
        zachtLijn(g, lijnPad([[22 * s, a.kruis[1] + 4], [K[0] + 1 * s, K[1]], [A[0] + 1 * s, A[1] + 16]]), t.l, 0.35, 1, 0.6);
        zachtLijn(g, lijnPad([[24 * s, a.kruis[1] + 4], [K[0] + 3 * s, K[1]], [A[0] + 3 * s, A[1] + 16]]), t.d, 0.3, 1, 0.8);
        zachtLijn(g, lijnPad([[A[0] - 12 * s, A[1] + 6], [A[0], A[1] + 1], [A[0] + 14 * s, A[1] + 6]]), t.d, 0.4, 1.6, 1.4);
      } });
    },
  });

  // ---- schoenen ----
  for (const [naam, soort, std, glans] of [['sneaker', 'sneaker', '#1d1e21', 0], ['kist', 'laars', '#2b2119', 1], ['net', 'net', '#151311', 1]]) {
    snit(naam, { plek: 'schoenen', voorbeeld: true,
      been(ctx, m, stuk, s) {
        const t0 = stof(m, stuk, std, glans ? { glans } : undefined);
        if (m.kant === 'zij') schoenZij(ctx, m, s, soort, t0); else schoen(ctx, m, s, soort, t0);
      },
    });
  }

  // ---- bovenlijf: hoodie ----
  snit('hoodie', { plek: 'bovenlijf', voorbeeld: true,
    eerst(ctx, m, stuk) {
      const b = m.b, t0 = stof(m, stuk, '#2e3034'), n = hals(m);
      if (m.kant === 'zij') { vorm(ctx, glad([[4, 112], [22, 96], [40, 104], [46, 124], [36, 140], [14, 134]], false, 1), t0, { kern: 0.6, rand: 1.2 }); return; }
      // de capuchon ligt achter de nek
      vorm(ctx, glad([[-n - 18, 130], [-n - 10, 100], [0, 92], [n + 10, 100], [n + 18, 130]], false, 1), t0, { kern: 0.7, rand: 0, onder: 0.4 });
      void b;
    },
    voor(ctx, m, stuk) {
      const a = m.a, b = m.b, t0 = stof(m, stuk, '#2e3034'), n = hals(m);
      const romp = rompPad(a, { e: 2 + m.L.buik * 2, zoom: 386, zoomB: b.heup + 1, hals: n + 6, halsY: 116 });
      vorm(ctx, romp, t0, { kern: 0.72, rand: 1.6, binnen: (g, t) => {
        if (m.kant === 'achter') { zachtLijn(g, lijnPad([[-n - 8, 120], [0, 150], [n + 8, 120]]), t.d, 0.5, 2.4, 2); return; }
        // buidelzak en boord
        const zak = glad([[-40, 314], [40, 314], [52, 366], [-52, 366]], false, 1);
        zachtVlak(g, zak, t.d, 0.18, 2);
        zachtLijn(g, lijnPad([[-40, 314], [40, 314]]), t.d, 0.6, 1.2, 0.6);
        for (const s of [-1, 1]) zachtLijn(g, lijnPad([[s * 40, 314], [s * 52, 366]]), t.d, 0.55, 1.4, 0.8);
        zachtLijn(g, lijnPad([[-38, 312], [38, 312]]), t.l, 0.2, 1, 0.6);
        for (let x = -b.heup; x < b.heup; x += 2.6) lijn(g, lijnPad([[x, 372], [x, 385]]), t.d, 0.45, 0.3);
        zachtLijn(g, lijnPad([[-b.heup, 371], [b.heup, 371]]), t.d, 0.5, 1.4, 0.8);
        for (const s of [-1, 1]) zachtLijn(g, lijnPad([[s * 30, 236], [s * 52, 222], [s * 70, 206]]), t.d, 0.35, 2.4, 2.2);
        zachtVlak(g, ellips(-30, 196, 24, 30), t.l, 0.18, 14);
      } });
      if (m.kant === 'achter') return;
      // halsrand met de capuchon die er rond ligt, trekkoorden
      const rand = glad([[-n - 12, 116], [-n, 108], [n, 108], [n + 12, 116], [n + 6, 132], [0, 140], [-n - 6, 132]], false, 1);
      vorm(ctx, rand, t0, { kern: 0.7, rand: 0, binnen: (g, t) => zachtLijn(g, lijnPad([[-n - 2, 114], [0, 132], [n + 2, 114]]), t.d, 0.6, 2, 1.6) });
      for (const s of [-1, 1]) {
        lijn(ctx, lijnPad([[s * 6, 130], [s * 7.5, 156], [s * 6.5, 180]]), mix(t0.b, '#b8b5ae', 0.7), 1.5, 0.85);
        vlak(ctx, ellips(s * 6.5, 182, 1.5, 2.6), mix(t0.b, '#8e8a82', 0.7));
      }
    },
    zij(ctx, m, stuk) {
      const a = m.a, t0 = stof(m, stuk, '#2e3034');
      vorm(ctx, rompZijPad(a, m.L, { e: 3, zoom: 386, halsX: -12, halsY: 118 }), t0, { kern: 0.72, rand: 2, binnen: (g, t) => {
        vlak(g, glad([[-70, 372], [70, 372], [70, 388], [-70, 388]], false, 1), t.s, 0.45);
        zachtLijn(g, lijnPad([[-50, 312], [-56, 366]]), t.d, 0.45, 1.4, 0.8);
        zachtVlak(g, ellips(-26, 196, 14, 30), t.l, 0.22, 12);
      } });
    },
    arm(ctx, m, stuk, s) {
      const a = m.a, t0 = stof(m, stuk, '#2e3034');
      vorm(ctx, mouwPad(a, s, { e: 2.5 + m.L.buik, lang: 3 }), t0, { kern: kern(s), rand: 2, binnen: (g, t) => {
        plooienMouw(g, a, s, t, 1);
        manchet(g, a, s, t, 9);
      } });
      m.mouwTot[R(s)] = 3;
    },
  });
  // geribde manchet aan het eind van een mouw, dwars op de onderarm (h = hoogte)
  function manchet(g, a, s, t, h) {
    const E = a.elleboog[R(s)], W = a.pols[R(s)], u = nrm(W[0] - E[0], W[1] - E[1]), n = [u[1], -u[0]];
    const q = (dl, dn) => [W[0] + u[0] * dl + n[0] * dn, W[1] + u[1] * dl + n[1] * dn];
    vlak(g, glad([q(-h, -16), q(-h, 16), q(4, 16), q(4, -16)], false, 1), t.s, 0.5);
    for (let i = -14; i < 15; i += 2.6) lijn(g, lijnPad([q(-h + 1, i), q(3, i)]), t.d, 0.5, 0.32);
  }

  // ---- jas: bomber ----
  snit('bomber', { plek: 'jas', voorbeeld: true,
    voor(ctx, m, stuk) {
      const a = m.a, b = m.b, L = m.L, t0 = stof(m, stuk, '#2a2e27'), n = hals(m);
      const romp = rompPad(a, { e: 6 + L.buik * 2, zoom: 382, zoomB: b.heup + 4, hals: n + 9, halsY: 122 });
      const achter = m.kant === 'achter';
      const open = glad([[-n - 4, 118], [n + 4, 118], [9, 175], [2, 228], [-2, 228], [-9, 175]], false, 1);
      ctx.save(); if (!achter) ctx.clip(metGat(romp, open), 'evenodd');
      vorm(ctx, romp, t0, { kern: 0.74, rand: 2.4, lijn: achter ? 1 : 0, binnen: (g, t) => {
        if (!achter) for (const s of [-1, 1]) {
          zachtLijn(g, lijnPad([[s * (n + 4), 118], [s * 9, 175], [s * 1.5, 228], [s * 1.5, 372]]), t.d, 0.7, 1.4, 0.6);
          zachtLijn(g, lijnPad([[s * (n + 5.5), 119], [s * 10.5, 175], [s * 3.2, 228], [s * 3.2, 372]]), t.l, 0.28, 0.9, 0.5);
          zachtLijn(g, lijnPad([[s * 26, 300], [s * 44, 345]]), t.d, 0.55, 1.6, 0.8);
          zachtLijn(g, lijnPad([[s * 27.5, 299], [s * 45.5, 344]]), t.l, 0.25, 1, 0.6);
          zachtLijn(g, lijnPad([[s * 20, 352], [s * 42, 336], [s * (b.taille + 2), 318]]), t.d, 0.5, 2.6, 2.2);
          zachtLijn(g, lijnPad([[s * 22, 350], [s * 42, 333]]), t.l, 0.22, 1.6, 1.4);
          zachtLijn(g, lijnPad([[s * 34, 230], [s * 54, 214], [s * 70, 200]]), t.d, 0.45, 2.4, 2.2);
          zachtLijn(g, lijnPad([[s * 30, 262], [s * 52, 250], [s * 68, 246]]), t.d, 0.3, 2.2, 2.4);
        }
        else zachtLijn(g, lijnPad([[-60, 300], [0, 316], [60, 300]]), t.d, 0.35, 2.6, 2.6);
        const boord = glad([[-b.heup - 6, 364], [b.heup + 6, 364], [b.heup + 5, 383], [-b.heup - 5, 383]], false, 1);
        vlak(g, boord, t.d, 0.6);
        zachtLijn(g, lijnPad([[-b.heup - 6, 363], [b.heup + 6, 363]]), t.l, 0.3, 1.2, 0.6);
        for (let x = -b.heup; x < b.heup; x += 2.6) lijn(g, lijnPad([[x, 365], [x, 381]]), t.d, 0.5, 0.35);
        zachtVlak(g, ellips(-34, 190, 26, 30), t.l, 0.22, 14);
      } });
      ctx.restore();
      if (!achter) {
        buitenOmtrek(ctx, romp, open, t0.k);
        zachtVlak(ctx, open, '#000000', 0.2, 3);
        for (const s of [-1, 1]) {
          const kr = glad([[s * (n + 2), 110], [s * (n + 16), 123], [s * (n + 12), 130], [s * (n + 3), 122]], false, 1);
          vorm(ctx, kr, t0, { kern: 0.7, rand: 0, binnen: (g, t) => { for (let i = 0; i < 6; i++) lijn(g, lijnPad([[s * (n + 3 + i * 2.2), 110 + i * 2.2], [s * (n + 1 + i * 2.2), 124]]), t.d, 0.45, 0.35); } });
        }
      } else {
        vorm(ctx, glad([[-n - 10, 112], [n + 10, 112], [n + 14, 126], [-n - 14, 126]], false, 1), t0, { kern: 0.7, rand: 0, binnen: (g, t) => { for (let x = -n - 12; x < n + 12; x += 2.4) lijn(g, lijnPad([[x, 113], [x, 125]]), t.d, 0.45, 0.35); } });
      }
    },
    zij(ctx, m, stuk) {
      const a = m.a, t0 = stof(m, stuk, '#2a2e27');
      vorm(ctx, rompZijPad(a, m.L, { e: 6, zoom: 382, halsX: -12, halsY: 122 }), t0, { kern: 0.72, rand: 2.6, binnen: (g, t) => {
        vlak(g, glad([[-70, 366], [70, 366], [70, 384], [-70, 384]], false, 1), t.s, 0.5);
        for (let x = -60; x < 60; x += 2.6) lijn(g, lijnPad([[x, 367], [x, 383]]), t.d, 0.5, 0.35);
        zachtLijn(g, lijnPad([[-32, 352], [-10, 340], [14, 344]]), t.d, 0.35, 2.4, 2.4);
        zachtVlak(g, ellips(-26, 196, 14, 30), t.l, 0.25, 12);
        zachtLijn(g, lijnPad([[-38, 126], [-54, 210], [-49, 368]]), t.d, 0.6, 1.4, 0.6);
        zachtLijn(g, lijnPad([[-36.5, 126], [-52.5, 210], [-47.5, 368]]), t.l, 0.25, 0.8, 0.5);
      } });
      vorm(ctx, glad([[-16, 112], [-4, 108], [16, 112], [18, 128], [-14, 130]], false, 1), t0, { kern: 0.6, rand: 0 });
    },
    arm(ctx, m, stuk, s) {
      const a = m.a, t0 = stof(m, stuk, '#2a2e27');
      vorm(ctx, mouwPad(a, s, { e: 6 + m.L.buik, lang: 2 }), t0, { kern: kern(s), rand: m.ver ? 0 : 2.4, binnen: (g, t) => {
        plooienMouw(g, a, s, t, 1.1);
        manchet(g, a, s, t, 11);
        if (s > 0 && m.kant === 'voor') { const S = a.schouder.l; zachtVlak(g, glad([[S[0] + 2, S[1] + 34], [S[0] + 18, S[1] + 34], [S[0] + 18, S[1] + 56], [S[0] + 2, S[1] + 56]], false, 1), t.d, 0.3, 1); }
      } });
      m.mouwTot[R(s)] = 2;
    },
  });

  // ---- bovenlijf: coltrui ----
  snit('col', { plek: 'bovenlijf', voorbeeld: true,
    voor(ctx, m, stuk) {
      const a = m.a, b = m.b, t0 = stof(m, stuk, '#25272b'), n = hals(m);
      vorm(ctx, rompPad(a, { e: 2, zoom: 372, zoomB: b.heup, hals: n + 2, halsY: 100 }), t0, { kern: 0.72, rand: 1, binnen: (g, t) => {
        for (const s of [-1, 1]) zachtLijn(g, lijnPad([[s * 26, 340], [s * 44, 330], [s * (b.taille + 2), 322]]), t.d, 0.35, 2.2, 2);
        for (let x = -b.heup; x < b.heup; x += 2.4) lijn(g, lijnPad([[x, 360], [x, 371]]), t.d, 0.35, 0.3);
      } });
      const kol = glad([[-n - 1, 92], [n + 1, 92], [n + 3, 114], [n + 1, 126], [0, 128], [-n - 1, 126], [-n - 3, 114]], false, 1);
      vorm(ctx, kol, t0, { kern: 0.72, rand: 1.4, binnen: (g, t) => {
        for (let x = -n - 2; x < n + 3; x += 2.4) zachtLijn(g, lijnPad([[x, 95], [x * 1.05, 126]]), t.d, 0.35, 0.7, 0.5);
        zachtLijn(g, lijnPad([[-n - 3, 108], [0, 110], [n + 3, 108]]), t.d, 0.5, 1.4, 1.2);
        zachtLijn(g, lijnPad([[-n - 3, 106], [-6, 107.5]]), t.l, 0.3, 1.2, 1);
      } });
    },
    zij(ctx, m, stuk) {
      const a = m.a, t0 = stof(m, stuk, '#25272b');
      vorm(ctx, rompZijPad(a, m.L, { e: 2, zoom: 372, halsX: -14, halsY: 100 }), t0, { kern: 0.72, rand: 1 });
      vorm(ctx, glad([[-19, 92], [24, 88], [28, 124], [-17, 128]], false, 1), t0, { kern: 0.7, rand: 1.2, binnen: (g, t) => {
        for (let y = 95; y < 126; y += 4) zachtLijn(g, lijnPad([[-18, y], [26, y - 2]]), t.d, 0.25, 0.7, 0.6);
      } });
    },
    arm(ctx, m, stuk, s) {
      const a = m.a, t0 = stof(m, stuk, '#25272b');
      vorm(ctx, mouwPad(a, s, { e: 1.5 + m.L.buik, lang: 2 }), t0, { kern: kern(s), rand: 1.4, binnen: (g, t) => { plooienMouw(g, a, s, t, 0.8); manchet(g, a, s, t, 8); } });
      m.mouwTot[R(s)] = 2;
    },
  });

  // ---- jas: leren jack ----
  snit('leer', { plek: 'jas', voorbeeld: true,
    voor(ctx, m, stuk) {
      const a = m.a, b = m.b, L = m.L, t0 = stof(m, stuk, '#1d1b1a', { glans: 1 }), n = hals(m);
      const achter = m.kant === 'achter';
      const jas = rompPad(a, { e: 4 + L.buik * 2, zoom: 392, zoomB: b.heup + 3, hals: n + 7, halsY: 118 });
      const open = glad([[-n - 2, 112], [n + 2, 112], [n, 150], [15, 250], [16, 393], [-16, 393], [-15, 250], [-n, 150]], false, 1);
      ctx.save(); if (!achter) ctx.clip(metGat(jas, open), 'evenodd');
      vorm(ctx, jas, t0, { kern: 0.74, rand: 2.6, lijn: achter ? 1 : 0, binnen: (g, t) => {
        zachtVlak(g, ellips(-46, 188, 16, 26, 0.2), mix(t.l, '#ffffff', 0.18), 0.45, 9);
        zachtVlak(g, ellips(40, 188, 12, 22, -0.2), t.l, 0.15, 9);
        zachtVlak(g, ellips(-30, 340, 12, 30), t.l, 0.22, 9);
        for (const s of [-1, 1]) {
          zachtLijn(g, lijnPad([[s * 22, 330], [s * 40, 318], [s * (b.taille + 4), 312]]), t.d, 0.5, 2.6, 2);
          zachtLijn(g, lijnPad([[s * 24, 326], [s * 40, 314]]), mix(t.l, '#ffffff', 0.2), 0.3, 1.2, 1);
          zachtLijn(g, lijnPad([[s * 44, 138], [s * 50, 230], [s * 48, 392]]), t.d, 0.45, 1, 0.5);
          if (!achter) zachtLijn(g, lijnPad([[s * 30, 336], [s * 48, 330]]), t.d, 0.7, 1.4, 0.4);
        }
        zachtLijn(g, lijnPad([[-b.heup - 5, 384], [b.heup + 5, 384]]), t.d, 0.6, 1.2, 0.5);
      } });
      ctx.restore();
      if (achter) return;
      buitenOmtrek(ctx, jas, open, t0.k);
      zachtLijn(ctx, lijnPad([[n, 150], [15, 250], [16, 393]]), '#000000', 0.5, 2.6, 1.8);
      zachtLijn(ctx, lijnPad([[-n, 150], [-15, 250], [-16, 393]]), '#000000', 0.35, 2.6, 1.8);
      for (const s of [-1, 1]) {
        const rev = glad([[s * (n + 3), 108], [s * (n + 22), 126], [s * (n + 26), 140], [s * 34, 168], [s * 24, 214], [s * 15, 248], [s * n, 150], [s * (n - 2), 122]], false, 1);
        vorm(ctx, rev, t0, { kern: s > 0 ? 0.5 : 0.85, rand: 1.6, boven: 0.25, binnen: (g, t) => {
          zachtVlak(g, ellips(s * 28, 150, 6, 18, 0.4 * s), mix(t.l, '#ffffff', 0.15), s < 0 ? 0.5 : 0.2, 4);
          zachtLijn(g, lijnPad([[s * (n + 22), 128], [s * (n + 8), 134]]), t.d, 0.6, 1.2, 0.5);
        } });
        zachtLijn(ctx, lijnPad([[s * 34, 170], [s * 25, 214], [s * 16, 248]]), '#000000', 0.35, 2.4, 2);
      }
    },
    zij(ctx, m, stuk) {
      const a = m.a, t0 = stof(m, stuk, '#1d1b1a', { glans: 1 });
      vorm(ctx, rompZijPad(a, m.L, { e: 4.5, zoom: 392, halsX: -8, halsY: 120 }), t0, { kern: 0.72, rand: 2.8, binnen: (g, t) => {
        zachtVlak(g, ellips(-28, 200, 10, 28), mix(t.l, '#ffffff', 0.2), 0.5, 8);
        zachtVlak(g, ellips(32, 220, 8, 30), t.r, 0.2, 8);
        zachtLijn(g, lijnPad([[-32, 336], [-8, 326], [16, 332]]), t.d, 0.55, 2.4, 2);
        zachtLijn(g, lijnPad([[-40, 140], [-52, 200], [-48, 390]]), '#000000', 0.5, 1.4, 0.8);
        zachtLijn(g, lijnPad([[10, 150], [14, 260], [12, 390]]), t.d, 0.4, 1, 0.5);
      } });
      vorm(ctx, glad([[-22, 116], [-8, 112], [18, 116], [22, 132], [-4, 140], [-28, 152]], false, 1), t0, { kern: 0.6, rand: 1.2, boven: 0.3 });
    },
    arm(ctx, m, stuk, s) {
      const a = m.a, t0 = stof(m, stuk, '#1d1b1a', { glans: 1 });
      vorm(ctx, mouwPad(a, s, { e: 3.5 + m.L.buik, lang: 6 }), t0, { kern: kern(s), rand: m.ver ? 0 : 2.4, binnen: (g, t) => {
        plooienMouw(g, a, s, t, 1.2);
        const S = a.schouder[R(s)], E = a.elleboog[R(s)], W = a.pols[R(s)];
        zachtVlak(g, ellips((S[0] + E[0]) / 2 - 2, (S[1] + E[1]) / 2 - 20, 6, 20), mix(t.l, '#ffffff', 0.2), s < 0 || m.kant === 'zij' ? 0.45 : 0.18, 6);
        zachtVlak(g, ellips((E[0] + W[0]) / 2, (E[1] + W[1]) / 2, 4, 20), t.l, s < 0 ? 0.3 : 0.1, 5);
      } });
      m.mouwTot[R(s)] = 6;
    },
  });

  // ---- nek: ketting (dunketting) ----
  snit('ketting', { plek: 'nek', voorbeeld: true,
    voor(ctx, m, stuk) {
      if (m.kant === 'achter') return;
      const n = hals(m), t0 = stof(m, stuk, '#cfccc4'), y = m.heeft('bovenlijf') && m.heeft('bovenlijf').snit === 'col' ? 124 : 128;
      const ket = lijnPad([[-n - 3, y], [-12, y + 18], [0, y + 24], [12, y + 18], [n + 3, y]]);
      lijn(ctx, ket, t0.d, 1.1, 0.9); lijn(ctx, ket, t0.l, 0.55, 0.9);
      vlak(ctx, ellips(-6, y + 21, 1.2, 0.8), '#ffffff', 0.6);
    },
    zij(ctx, m, stuk) {
      const t0 = stof(m, stuk, '#cfccc4');
      lijn(ctx, lijnPad([[-17, 124], [-27, 150], [-29, 160]]), t0.l, 0.6, 0.8);
    },
  });

  // ---- bovenlijf: overhemd ----
  snit('overhemd', { plek: 'bovenlijf', voorbeeld: true,
    voor(ctx, m, stuk) {
      const a = m.a, b = m.b, t0 = stof(m, stuk, '#d8d4cb'), n = hals(m);
      vorm(ctx, rompPad(a, { e: 0.5, zoom: 380, zoomB: b.taille + 2, hals: n + 3, halsY: 108 }), t0, { kern: 0.72, rand: 0.8, binnen: (g, t) => {
        if (m.kant === 'achter') { zachtLijn(g, lijnPad([[-50, 150], [0, 156], [50, 150]]), t.s, 0.5, 1, 0.6); return; }
        zachtLijn(g, lijnPad([[0, 140], [0, 380]]), t.s, 0.6, 1, 0.6);
        for (const y of [168, 214, 260, 306]) vlak(g, ellips(1.6, y, 1.4, 1.4), t.s, 0.9);
        zachtVlak(g, ellips(6, 210, 10, 60), t.s, 0.35, 10);
        for (const s of [-1, 1]) zachtLijn(g, lijnPad([[s * 18, 344], [s * 38, 332], [s * (b.taille + 1), 322]]), t.s, 0.4, 2, 2);
      } });
      if (m.kant === 'achter') return;
      const v = glad([[-n + 4, 104], [n - 4, 104], [6, 134], [0, 144], [-6, 134]], false, 1);
      vorm(ctx, v, m.huid, { kern: 0.62, rand: 0, lijn: 0, binnen: (g, t) => { zachtVlak(g, ellips(0, 108, 20, 14), t.d, 0.75, 5); zachtVlak(g, ellips(4, 132, 6, 12), t.s, 0.5, 4); } });
      for (const s of [-1, 1]) {
        const kr = glad([[s * (n - 1), 100], [s * (n + 6), 106], [s * (n + 10), 122], [s * 10, 142], [s * 7, 138], [s * (n - 2), 110]], false, 1);
        vorm(ctx, kr, t0, { kern: s > 0 ? 0.45 : 0.85, rand: 0, boven: 0.2, lijn: 0.8 });
      }
    },
    zij(ctx, m, stuk) {
      const a = m.a, t0 = stof(m, stuk, '#d8d4cb');
      vorm(ctx, rompZijPad(a, m.L, { e: 1, zoom: 380, halsX: -16, halsY: 106 }), t0, { kern: 0.7, rand: 0 });
      vorm(ctx, glad([[-18, 100], [4, 98], [6, 116], [-14, 122]], false, 1), t0, { kern: 0.6, rand: 0, boven: 0.25 });
    },
    arm(ctx, m, stuk, s) {
      const a = m.a, t0 = stof(m, stuk, '#d8d4cb');
      vorm(ctx, mouwPad(a, s, { e: 1 + m.L.buik, lang: 4 }), t0, { kern: kern(s), rand: 0.8, binnen: (g, t) => {
        plooienMouw(g, a, s, t, 0.7);
        const E = a.elleboog[R(s)], W = a.pols[R(s)], u = nrm(W[0] - E[0], W[1] - E[1]), nn = [u[1], -u[0]];
        zachtLijn(g, lijnPad([[W[0] - u[0] * 8 - nn[0] * 14, W[1] - u[1] * 8 - nn[1] * 14], [W[0] - u[0] * 8 + nn[0] * 14, W[1] - u[1] * 8 + nn[1] * 14]]), t.s, 0.6, 1, 0.5);
      } });
      m.mouwTot[R(s)] = 4;
    },
  });

  // ---- jas: colbert (pakjas) ----
  snit('colbert', { plek: 'jas', voorbeeld: true,
    voor(ctx, m, stuk) {
      const a = m.a, b = m.b, L = m.L, t0 = stof(m, stuk, '#23262d'), n = hals(m);
      const achter = m.kant === 'achter';
      const col = rompPad(a, { e: 3 + L.buik * 2, zoom: 400, zoomB: b.heup + 2, zoomMidden: 6, hals: n + 8, halsY: 112 });
      const opening = glad([[-n - 1, 104], [n + 1, 104], [n - 2, 150], [10, 222], [1, 296, 1], [16, 404], [-16, 404], [-1, 296, 1], [-10, 222], [-n + 2, 150]], false, 1);
      ctx.save(); if (!achter) ctx.clip(metGat(col, opening), 'evenodd');
      vorm(ctx, col, t0, { kern: 0.74, rand: 2, lijn: achter ? 1 : 0, binnen: (g, t) => {
        if (achter) { zachtLijn(g, lijnPad([[0, 140], [0, 404]]), t.d, 0.45, 1, 0.6); return; }
        for (const s of [-1, 1]) {
          zachtLijn(g, lijnPad([[s * 18, 320], [s * 34, 306], [s * 46, 296]]), t.d, 0.3, 2, 2);
          zachtLijn(g, lijnPad([[s * 32, 344], [s * 56, 342]]), t.d, 0.6, 1.2, 0.4);
          zachtLijn(g, lijnPad([[s * 32, 345.5], [s * 56, 343.5]]), t.l, 0.25, 0.8, 0.4);
        }
        zachtLijn(g, lijnPad([[-48, 196], [-30, 194]]), t.d, 0.5, 1, 0.4);
        vlak(g, ellips(4, 300, 2.2, 2.2), t.d, 0.9);
      } });
      ctx.restore();
      if (achter) return;
      buitenOmtrek(ctx, col, opening, t0.k);
      for (const s of [-1, 1]) {
        const rev = glad([[s * (n + 1), 104], [s * (n + 14), 116], [s * (n + 18), 132], [s * (n + 12), 138], [s * 38, 178], [s * 2, 296, 1], [s * 10, 222], [s * (n - 2), 150]], false, 1);
        vorm(ctx, rev, t0, { kern: s > 0 ? 0.45 : 0.85, rand: 1.2, boven: 0.25, binnen: (g, t) => zachtLijn(g, lijnPad([[s * (n + 12), 138], [s * (n + 4), 140]]), t.d, 0.6, 1, 0.4) });
        zachtLijn(ctx, lijnPad([[s * 38, 180], [s * 6, 290]]), '#000000', 0.3, 2, 2);
      }
    },
    zij(ctx, m, stuk) {
      const a = m.a, t0 = stof(m, stuk, '#23262d');
      vorm(ctx, rompZijPad(a, m.L, { e: 3, zoom: 404, halsX: -10, halsY: 114 }), t0, { kern: 0.72, rand: 1.6, binnen: (g, t) => {
        zachtLijn(g, lijnPad([[-30, 340], [-6, 338]]), t.d, 0.6, 1.2, 0.4);
        zachtLijn(g, lijnPad([[-36, 150], [-48, 230], [-44, 404]]), '#000000', 0.4, 1.2, 0.8);
      } });
      vorm(ctx, glad([[-18, 108], [-4, 106], [10, 112], [12, 130], [-8, 138], [-30, 160]], false, 1), t0, { kern: 0.6, rand: 1, boven: 0.3 });
    },
    arm(ctx, m, stuk, s) {
      const a = m.a, t0 = stof(m, stuk, '#23262d');
      vorm(ctx, mouwPad(a, s, { e: 3 + m.L.buik, lang: 0 }), t0, { kern: kern(s), rand: m.ver ? 0 : 2, binnen: (g, t) => plooienMouw(g, a, s, t, 0.9) });
      m.mouwTot[R(s)] = 0;
    },
  });

  // ---- overjas ----
  snit('overjas', { plek: 'overjas', voorbeeld: true,
    eerst(ctx, m, stuk) {
      if (m.kant !== 'voor') return;
      const t0 = stof(m, stuk, '#2f2d2b');
      vorm(ctx, glad([[-30, 392, 1], [30, 392, 1], [38, 584, 1], [-38, 584, 1]], false, 1), tonen(donker(t0.b, 0.25)), { kern: 0.5, rand: 0, onder: 0.5 });
    },
    voor(ctx, m, stuk) {
      const a = m.a, b = m.b, L = m.L, t0 = stof(m, stuk, '#2f2d2b'), n = hals(m);
      const achter = m.kant === 'achter';
      const oj = rompPad(a, { e: 8 + L.buik * 2, zoom: 586, zoomB: b.heup + 20, hals: n + 10, halsY: 118, val: [[b.taille + 12 + L.buik * 2, 330], [b.heup + 14, 400], [b.heup + 17, 480]] });
      const ojOpen = glad([[-n - 2, 112], [n + 2, 112], [n + 6, 150], [30, 226], [34, 360], [40, 580], [-40, 580], [-34, 360], [-30, 226], [-n - 6, 150]], false, 1);
      ctx.save(); if (!achter) ctx.clip(metGat(oj, ojOpen), 'evenodd');
      vorm(ctx, oj, t0, { kern: 0.74, rand: 2.6, lijn: achter ? 1 : 0, onder: 0.3, binnen: (g, t) => {
        for (const s of [-1, 1]) {
          zachtLijn(g, lijnPad([[s * 58, 430], [s * 62, 500], [s * 64, 570]]), t.d, 0.4, 3, 3);
          zachtLijn(g, lijnPad([[s * 50, 436], [s * 52, 500], [s * 52, 570]]), t.l, 0.14, 2.6, 2.6);
          zachtLijn(g, lijnPad([[s * 78, 440], [s * 84, 520], [s * 88, 570]]), t.d, 0.3, 2.6, 3);
          if (!achter) {
            zachtLijn(g, lijnPad([[s * 50, 404], [s * 64, 444]]), t.d, 0.7, 1.6, 0.5);
            zachtLijn(g, lijnPad([[s * 51.5, 403], [s * 65.5, 443]]), t.l, 0.25, 1, 0.5);
          }
        }
        if (achter) zachtLijn(g, lijnPad([[0, 470], [0, 586]]), '#000000', 0.5, 1.2, 0.6);
        zachtVlak(g, ellips(-56, 200, 18, 34), t.l, 0.2, 12);
      } });
      ctx.restore();
      if (achter) return;
      buitenOmtrek(ctx, oj, ojOpen, t0.k);
      for (const s of [-1, 1]) {
        const rev = glad([[s * (n + 2), 108], [s * (n + 24), 122], [s * (n + 32), 140], [s * (n + 24), 146], [s * 52, 196], [s * 30, 226], [s * (n + 6), 150], [s * (n - 1), 122]], false, 1);
        vorm(ctx, rev, t0, { kern: s > 0 ? 0.45 : 0.85, rand: 1.6, boven: 0.25, binnen: (g, t) => zachtLijn(g, lijnPad([[s * (n + 24), 146], [s * (n + 10), 148]]), t.d, 0.6, 1.2, 0.5) });
        zachtLijn(ctx, lijnPad([[s * 52, 198], [s * 32, 226], [s * 36, 360], [s * 40, 572]]), '#000000', 0.32, 2.4, 2);
      }
    },
    zij(ctx, m, stuk) {
      const a = m.a, L = m.L, t0 = stof(m, stuk, '#2f2d2b');
      const oj = rompZijPad(a, L, { e: 9, zoom: 586, halsX: -4, halsY: 118, zoomVoor: -48 - L.buik * 10, zoomAchter: 52 });
      const open = glad([[-80, 150], [-34, 160], [-40, 400], [-44, 600], [-80, 600]], false, 1);
      ctx.save(); ctx.clip(metGat(oj, open), 'evenodd');
      vorm(ctx, oj, t0, { kern: 0.72, rand: 2.8, lijn: 0, onder: 0.3, binnen: (g, t) => {
        zachtLijn(g, lijnPad([[10, 420], [14, 500], [16, 584]]), t.d, 0.45, 3, 3);
        zachtLijn(g, lijnPad([[-10, 430], [-12, 584]]), t.l, 0.15, 3, 3);
        zachtLijn(g, lijnPad([[32, 420], [38, 584]]), t.d, 0.35, 3, 3);
        zachtVlak(g, ellips(-22, 200, 12, 30), t.l, 0.25, 10);
        zachtLijn(g, lijnPad([[44, 470], [46, 586]]), '#000000', 0.5, 1.2, 0.6);
      } });
      ctx.restore();
      omtrek(ctx, oj, t0.k, 1, 0.85);
      zachtLijn(ctx, lijnPad([[-34, 160], [-40, 400], [-44, 586]]), '#000000', 0.45, 2.4, 1.6);
      vorm(ctx, glad([[-10, 112], [4, 108], [22, 114], [26, 134], [-2, 146], [-32, 164], [-24, 140]], false, 1), t0, { kern: 0.6, rand: 1.4, boven: 0.3 });
    },
    arm(ctx, m, stuk, s) {
      const a = m.a, t0 = stof(m, stuk, '#2f2d2b');
      vorm(ctx, mouwPad(a, s, { e: 6 + m.L.buik, lang: m.handVorm[R(s)] === 'zak' ? 0 : 4, wijd: 2 }), t0, { kern: kern(s), rand: m.ver ? 0 : 2.6, binnen: (g, t) => plooienMouw(g, a, s, t, 1) });
      m.mouwTot[R(s)] = 4;
    },
  });

  // ---- pols: horloge (regent) ----
  snit('horloge', { plek: 'pols', voorbeeld: true,
    arm(ctx, m, stuk, s) {
      if (s < 0 || m.handVorm[R(s)] === 'zak') return;          // om zijn linkerpols
      const a = m.a, E = a.elleboog[R(s)], W = a.pols[R(s)], u = nrm(W[0] - E[0], W[1] - E[1]);
      const t0 = stof(m, stuk, '#b9b2a2');
      const d = (m.mouwTot[R(s)] || 0) + 5, x = W[0] + u[0] * d, y = W[1] + u[1] * d, hoek = Math.atan2(u[1], u[0]) - Math.PI / 2;
      const zij = m.kant === 'zij';
      vlak(ctx, ellips(x, y, zij ? 6 : 10, 3.2, hoek), t0.d);
      vlak(ctx, ellips(x + (zij ? 0 : 2), y, zij ? 4.4 : 5.4, 4.6, hoek), t0.b, 0.95);
      vlak(ctx, ellips(x + (zij ? 0 : 2), y, zij ? 3.2 : 4, 3.4, hoek), mix(t0.d, '#e8e4dc', 0.6), 0.9);
      vlak(ctx, ellips(x + (zij ? -1 : 0.6), y - 1.4, 1.2, 0.7, hoek), '#ffffff', 0.7);
    },
    voor() {}, zij() {},
  });

  /* ================================================================ voorbeeldoutfits ==== */
  // De drie outfits van ronde 1 als stukken uit de catalogus (vaste ids, overleg PC2). Kleur: de basisvariant.
  const OUTFIT_IDS = {
    straat: { bovenlijf: 'zhoodie', jas: 'bomber', broek: 'spijker', schoenen: 'sneakers' },
    midden: { bovenlijf: 'col', jas: 'leer', broek: 'donkerjeans', schoenen: 'laarzen', nek: 'dunketting' },
    top: { bovenlijf: 'overhemd', jas: 'pakjas', overjas: 'overjas', broek: 'pakbroek', schoenen: 'veterschoen', pols: 'regent' },
  };
  const SNIT_VAN_ID = { zhoodie: 'hoodie', bomber: 'bomber', spijker: 'jeans', sneakers: 'sneaker', col: 'col', leer: 'leer', donkerjeans: 'jeans',
    laarzen: 'kist', dunketting: 'ketting', overhemd: 'overhemd', pakjas: 'colbert', overjas: 'overjas', pakbroek: 'pantalon', veterschoen: 'net', regent: 'horloge' };
  const VASTE_KLEUR = { zhoodie: '#26272b', bomber: '#2a2e27', spijker: '#2e3747', sneakers: '#1d1e21', col: '#25272b', leer: '#1d1b1a', donkerjeans: '#23272f',
    laarzen: '#2b2119', dunketting: '#cfccc4', overhemd: '#d8d4cb', pakjas: '#23262d', overjas: '#2f2d2b', pakbroek: '#23262d', veterschoen: '#151311', regent: '#c9a54a' };
  const MAT = { leer: 'leer', laarzen: 'leer', veterschoen: 'leer', dunketting: 'metaal', regent: 'metaal' };
  function outfit(naam) {
    const ids = OUTFIT_IDS[naam] || OUTFIT_IDS.straat;
    return Object.keys(ids).map((plek) => {
      const id = ids[plek], st = { plek, id, snit: SNIT_VAN_ID[id], c: { id: 'vast', c: VASTE_KLEUR[id] } };
      if (MAT[id]) st.mat = MAT[id];
      return st;
    });
  }
  const OUTFITS = { straat: outfit('straat'), midden: outfit('midden'), top: outfit('top') };

  // snitten die zich aanmeldden voordat dit bestand laadde (wachtrij van PC6/PC7, _snitWacht van PC8)
  for (const rij of [Man.wachtrij, Man._snitWacht]) if (Array.isArray(rij)) for (const [n, d] of rij.splice(0)) snit(n, d);
  Object.assign(Man, { snit, snitVan, SNITTEN, LAAG, FASE, faseVan: fase, OUTFITS, OUTFIT_IDS });
  Man.kleding = { rompPad, mouwPad, pijpPad, rompZijPad, pijpZijPad, buis, buisPunten, buitenOmtrek, metGat, schoen, schoenZij,
    plooienMouw, plooienBroek, plooienPijpZij, manchet, stof, R };
  void licht;
}(typeof globalThis !== 'undefined' ? globalThis : this));
