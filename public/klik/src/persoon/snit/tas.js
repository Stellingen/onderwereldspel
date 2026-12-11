/* Persoon: snitfamilie tas (M3-K deel B; ontwerp 06 v2 §2.1, §3.4, §3.7 "tas (rug, schuin, heup of hand)"; STIJL.md §1).
 *
 * Schoudertasje en slingtas schuin over de borst, rugzak, bezorgrugzak en sporttas of weekendtas in de hand. De banden lopen
 * van schouder naar heup langs de ankers (hulpB.verrijk); het tasdeel achter de rug ligt in `tas-rug` (achter het lijf bij
 * voor, eroverheen bij achter), banden over de borst in `tas-rug-band`, een tas op de borst in `tas-heup`, een tas in de
 * hand in `tas-hand`. Materiaal: nylon met glans, leer, reflecterend, camouflage, ritsen met een metalen trekker.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const HB = NODE ? require('./hoed.js').hulpB : (wortel.OW.Persoon.snitB || {}).hulp;
  if (!HB) throw new Error('snit/tas: laad eerst snit/hoed.js');
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  const { vorm, vlak, lijn, stiksel, tonenMetaal, tonenLeer, tonenStof, kleurHex, glans, metaalIn, verrijk, zaadVan, mix, glad, ellips, pad, lerp, lerpP, F, S } = HB;

  const SNITTEN = ['heuptas', 'rugzak', 'sporttas', 'bezorgbox'];

  function teken(V, R, stuk, c) {
    const A = verrijk(V, R, c);
    const f = TEKEN[stuk.snit];
    if (!f) return { melding: 'onbekende snit ' + stuk.snit };
    const hex = kleurHex(stuk.c, '#1c1c1f');
    const mat = stuk.mat;
    const T = mat === 'leer' ? tonenLeer(hex) : mat === 'reflecterend' ? Object.assign({}, tonenMetaal('#b9bbbe'), { glim: '#ffffff' }) : tonenStof(hex);
    if (mat === 'nylon' || !mat) T.glim = mix(T.b, '#ffffff', 0.45);
    const T2 = stuk.c2 ? tonenStof(kleurHex(stuk.c2)) : null;
    f(V, A, stuk, T, T2);
    return { verbergt: [] };
  }
  const TEKEN = {};
  const lijnB = (A, w) => (A.lod === 0 ? { px: Math.max(1.1, w) } : null);

  // Band als vlak met twee randen (breedte w), langs een reeks punten.
  function band(pts, w) {
    const L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      L.push([pts[i][0] - dy * w / 2, pts[i][1] + dx * w / 2]); R.push([pts[i][0] + dy * w / 2, pts[i][1] - dx * w / 2]);
    }
    return glad(L.concat(R.reverse()), true, 0.7);
  }
  function bandIn(pts, T, lod) {
    const uit = [];
    if (lod > 1) { uit.push(stiksel(glad(pts.map((p) => [p[0] - 0.9, p[1]])), T.h, 0.25, 0.55), stiksel(glad(pts.map((p) => [p[0] + 0.9, p[1]])), T.h, 0.25, 0.55)); }
    return uit;
  }
  function patroon(stuk, x0, y0, x1, y1, T, lod) {
    if (lod === 0 || !stuk.pat) return [];
    if (stuk.pat === 'camouflage') {
      const kl = ['#5b5f32', '#3a3a24', '#8f8a5c'], z = zaadVan(stuk), uit = [];
      for (let i = 0; i < 14; i++) {
        const x = lerp(x0, x1, ((i * 37 + z) % 100) / 100), y = lerp(y0, y1, ((i * 53 + z * 7) % 100) / 100);
        uit.push(F(glad([[x - 3, y], [x - 1, y - 2], [x + 2.6, y - 1.4], [x + 3.4, y + 1], [x, y + 2.2]], true), kl[i % 3], 0.85));
      }
      return uit;
    }
    if (stuk.pat === 'briefjes') {   // bankbiljetten die uit de half open rits steken
      return [];
    }
    return [];
  }
  function rits(pts, T, lod, trekker) {
    const uit = [S(glad(pts), T.d, lod === 0 ? 1.2 : 0.9, 0.9)];
    if (lod > 1) uit.push(S(glad(pts), mix(T.b, '#9aa0a8', 0.4), 0.5, 0.8, { dash: [0.4, 0.4], cap: 'butt' }));
    return uit;
  }
  function trekker(V, laag, p, lod) {
    if (lod === 0) return;
    const M = tonenMetaal('#a8adb3');
    vorm(V, laag, glad([[p[0] - 0.7, p[1] - 0.4], [p[0] + 0.7, p[1] - 0.4], [p[0] + 0.9, p[1] + 3], [p[0] - 0.9, p[1] + 3]], true, 0.6), M, { sx: 0.2, sy: 0.2, hx: 0.1, hy: 0.1, rw: 0.2, lw: 0.5, in: lod > 1 ? [F(ellips(p[0] - 0.2, p[1] + 0.6, 0.3, 0.5), M.glim, 0.9)] : [] });
  }

  /* ---------------------------------------------------------------- schuin over de borst ---- */
  TEKEN.heuptas = function (V, A, stuk, T, T2) {
    const lod = A.lod, mid = lod >= 1, sling = stuk.id === 'slingtas';
    const bw = sling ? 2.4 : 1.8;
    const BT = tonenStof(mix(T.b, '#000000', 0.25));
    if (A.kant === 'zij') {
      const sh = A.schouder[1], r = A.rug, b = A.borst;
      const top = [b[0] + 0.6, b[1] - 4], hh = sling ? 22 : 15, dd = sling ? 8 : 6.4;
      lijn(V, 'tas-rug-band', glad([[r[0] + 2, r[1] + 22], [r[0] + 3, r[1] + 6], [sh[0], sh[1] - 1.6], [lerp(sh[0], top[0], 0.6), lerp(sh[1], top[1], 0.5)], top]), BT.d, bw + 0.6, 1, lijnB(A, 1.6));
      lijn(V, 'tas-rug-band', glad([[r[0] + 2, r[1] + 22], [r[0] + 3, r[1] + 6], [sh[0], sh[1] - 1.6], [lerp(sh[0], top[0], 0.6), lerp(sh[1], top[1], 0.5)], top]), BT.b, bw, 1, lijnB(A, 1.2));
      const d = glad([[top[0] - 1, top[1]], [top[0] + dd, top[1] + 2, 0], [top[0] + dd + 1, top[1] + hh * 0.6], [top[0] + dd - 1, top[1] + hh, 1], [top[0] - 1, top[1] + hh - 1, 1]], true, 0.8);
      vorm(V, 'tas-heup', d, T, { sx: 1.6, sy: 1, hx: 0.6, hy: 0.4, rw: 1, in: [F(ellips(top[0] + dd * 0.3, top[1] + hh * 0.3, dd * 0.3, hh * 0.25), T.h, 0.4), glans([[top[0] + dd * 0.5, top[1] + 3], [top[0] + dd * 0.7, top[1] + hh * 0.5]], T, 0.8, 0.5)].concat(rits([[top[0], top[1] + 2], [top[0] + dd, top[1] + 3.6]], T, lod)) });
      trekker(V, 'tas-heup', [top[0] + dd - 0.6, top[1] + 3.6], lod);
      return;
    }
    // voor: van de schouder (beeldrechts) schuin naar de heup (beeldlinks); achter: gespiegeld
    const ach = A.kant === 'achter';
    const s0 = A.schouder[ach ? -1 : 1], h1 = A.heup[ach ? 1 : -1];
    const s1 = [s0[0] - (ach ? -2 : 2), s0[1] - 1.4];
    const tas = ach ? null : lerpP(s0, h1, sling ? 0.38 : 0.56);
    const pts = [s1, lerpP(s0, h1, 0.3), lerpP(s0, h1, 0.62), [h1[0] + (ach ? -2 : 2), h1[1] - 4]];
    vorm(V, 'tas-rug-band', band(pts, bw + 0.4), BT, { sx: 0.4, sy: 0.4, hx: 0.3, hy: 0.2, rw: 0.3, lw: 0.9, in: bandIn(pts, BT, lod) });
    if (mid && !ach) {   // gesp halverwege de band
      const g = lerpP(s0, h1, 0.2), M = tonenMetaal('#2e3034');
      vorm(V, 'tas-rug-band', glad([[g[0] - 2.2, g[1] - 1.6], [g[0] + 2.2, g[1] - 1.6], [g[0] + 2.2, g[1] + 1.6], [g[0] - 2.2, g[1] + 1.6]], true, 0.5), M, { sx: 0.3, sy: 0.3, lw: 0.6, in: metaalIn(g[0], g[1], 2, 1.4, M, lod) });
    }
    if (ach) return;
    const w = sling ? 13 : 12, h = sling ? 16 : 9.6, cx = tas[0], cy = tas[1];
    // tasje: afgeronde rechthoek, iets gedraaid langs de band
    const hoek = Math.atan2(h1[1] - s0[1], h1[0] - s0[0]) - Math.PI / 2;
    const rot = (x, y) => { const c = Math.cos(hoek * 0.35), s = Math.sin(hoek * 0.35); return [cx + x * c - y * s, cy + x * s + y * c]; };
    const om = [[-w, -h * 0.6], [-w * 0.6, -h], [w * 0.6, -h], [w, -h * 0.6], [w * 1.04, h * 0.5], [w * 0.7, h], [-w * 0.7, h], [-w * 1.04, h * 0.5]].map(([x, y]) => rot(x, y));
    const inn = [F(glad([rot(w * 0.1, -h), rot(w, -h * 0.6), rot(w * 1.04, h * 0.5), rot(w * 0.7, h), rot(w * 0.2, h)], true), T.s, 0.45), F(ellips(...rot(-w * 0.45, -h * 0.4), w * 0.35, h * 0.3), T.h, 0.45)];
    inn.push(...patroon(stuk, cx - w, cy - h, cx + w, cy + h, T, lod));
    inn.push(...rits([rot(-w * 0.85, -h * 0.25), rot(0, -h * 0.4), rot(w * 0.85, -h * 0.25)], T, lod));
    if (mid) inn.push(glans([rot(-w * 0.6, h * 0.1), rot(-w * 0.2, -h * 0.05)], T, 0.9, stuk.mat === 'reflecterend' ? 0.9 : 0.5));
    if (stuk.mat === 'reflecterend' && mid) inn.push(F(glad([rot(-w, -h * 0.1), rot(w, -h * 0.1), rot(w, h * 0.15), rot(-w, h * 0.15)], true), '#ffffff', 0.35));
    if (mid) {   // logolapje (Kade 13 of Nachtuil) in contrast
      const lc = sling ? '#c9a54a' : mix(T.b, '#ecebe6', 0.8);
      inn.push(F(glad([rot(-2.2, h * 0.35), rot(2.2, h * 0.35), rot(2.2, h * 0.7), rot(-2.2, h * 0.7)], true), sling ? '#2a2a2e' : lc, 0.95));
      if (sling) inn.push(F(ellips(...rot(-0.8, h * 0.52), 0.5, 0.5), lc, 1), F(ellips(...rot(0.8, h * 0.52), 0.5, 0.5), lc, 1));
    }
    if (lod > 1) inn.push(stiksel(glad(om.concat([om[0]]).map((p) => lerpP(p, [cx, cy], 0.1))), T.h, 0.25, 0.5));
    vorm(V, 'tas-heup', glad(om, true, 0.8), T, { sx: 1.8, sy: 1.2, hx: 0.7, hy: 0.5, rw: 1, in: inn });
    trekker(V, 'tas-heup', rot(w * 0.75, -h * 0.28), lod);
  };

  /* ---------------------------------------------------------------- rugzak en bezorgbox ---- */
  function rugMaat(A, box) {
    const breed = (A.SW || 40) * (box ? 1.2 : 0.84), top = A.yS - (box ? 16 : 4), onder = A.taille + (box ? 10 : 12);
    return { breed, top, onder };
  }
  function schouderbanden(V, A, T, lod, box) {
    const BT = tonenStof(mix(T.b, '#000000', 0.3));
    const ach = A.kant === 'achter';
    for (const sg of [-1, 1]) {
      const s = A.schouder[sg], ok = A.romp.punt ? A.romp.punt(sg * ((A.CW || 34) - 3), A.yS + 30) : s;
      const pts = ach ? [[s[0] - sg * 1, s[1] - 1], [s[0] - sg * 2, s[1] + 12], [lerp(s[0], ok[0], 0.4) - sg * 3, A.yS + 34]]
        : [[s[0] - sg * 1.5, s[1] - 1.6], [s[0] - sg * 1, s[1] + 6], [lerp(s[0], ok[0], 0.5), A.yS + 20], [ok[0] - sg * 1.5, A.yS + 30]];
      vorm(V, ach ? 'tas-rug' : 'tas-rug-band', band(pts, box ? 5.2 : 4.4), BT, { sx: 0.8, sy: 0.6, hx: 0.4, hy: 0.3, rw: sg > 0 ? 0.5 : 0, lw: 0.9,
        in: bandIn(pts, BT, lod).concat(lod > 0 && !ach ? [F(glad([[pts[2][0] - 2.4, pts[2][1] - 1.2], [pts[2][0] + 2.4, pts[2][1] - 1.2], [pts[2][0] + 2.4, pts[2][1] + 1.6], [pts[2][0] - 2.4, pts[2][1] + 1.6]], true, 0.4), tonenMetaal('#2e3034').b, 1)] : []) });
    }
    if (!ach && lod > 0) {   // borstband
      const y = A.yS + 18, a = A.romp.punt(-10, y), b = A.romp.punt(10, y);
      vorm(V, 'tas-rug-band', band([a, b], 1.6), BT, { sx: 0.3, sy: 0.3, lw: 0.7 });
      vlak(V, 'tas-rug-band', ellips((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 2, 1.4), '#1c1c1f', 1);
    }
  }
  TEKEN.rugzak = function (V, A, stuk, T, T2) {
    const lod = A.lod, mid = lod >= 1, hoog = lod >= 2;
    const { breed, top, onder } = rugMaat(A, false);
    if (A.kant === 'zij') {
      const r = A.rug, x0 = r[0] + 1, diep = 15;
      const d = glad([[x0, top + 2], [x0 - diep * 0.7, top], [x0 - diep, top + 10], [x0 - diep - 1.4, onder - 8], [x0 - diep + 1, onder, 1], [x0 + 1, onder - 1, 1]], true, 0.8);
      const inn = [F(ellips(x0 - diep * 0.4, top + 10, diep * 0.3, 8), T.h, 0.4), F(glad([[x0 - diep * 0.4, onder - 20], [x0 - diep - 1.2, onder - 18], [x0 - diep, onder], [x0 - diep * 0.4, onder]], true), T.s, 0.5)].concat(rits([[x0 - diep * 0.3, top + 1], [x0 - diep - 0.6, top + 12], [x0 - diep - 1, onder - 6]], T, lod));
      vorm(V, 'tas-rug', d, T, { sx: 2.4, sy: 1, hx: 0.8, hy: 0.6, rw: 1, in: inn });
      const sh = A.schouder[1], BT = tonenStof(mix(T.b, '#000000', 0.3));
      const pts = [[x0 - 1, top + 3], [sh[0] - 3, sh[1] - 2.6], [sh[0] + 6, sh[1] + 4], [A.borst[0] - 2, A.yS + 26], [x0 + 2, onder - 8]];
      vorm(V, 'tas-rug-band', band(pts, 4.2), BT, { sx: 0.6, sy: 0.4, hx: 0.3, hy: 0.3, rw: 0.4, lw: 0.9, in: bandIn(pts, BT, lod) });
      return;
    }
    const cx = A.cx + (A.kant === 'achter' ? 0 : 0), w = breed;
    const lichaam = glad([[cx - w, top + 6], [cx - w * 0.8, top], [cx + w * 0.8, top], [cx + w, top + 6], [cx + w * 1.04, onder - 6], [cx + w * 0.92, onder, 1], [cx - w * 0.92, onder, 1], [cx - w * 1.04, onder - 6]], true, 0.8);
    if (A.kant === 'voor') {
      vorm(V, 'tas-rug', lichaam, T, { sx: 3, sy: 1.2, hx: 0.6, hy: 0.4, rw: 1, in: [F(ellips(cx + w * 0.6, (top + onder) / 2, w * 0.4, (onder - top) * 0.4), T.s, 0.4)] });
      schouderbanden(V, A, T, lod, false);
      return;
    }
    // achter: het hele pak met voorvak, ritsen, handvat en compressiebanden
    const inn = [F(ellips(cx - w * 0.45, top + 10, w * 0.4, 8), T.h, 0.4), F(ellips(cx + w * 0.55, (top + onder) / 2 + 4, w * 0.35, (onder - top) * 0.38), T.s, 0.45)];
    inn.push(...rits([[cx - w * 0.85, top + 6], [cx, top + 1], [cx + w * 0.85, top + 6]], T, lod));
    if (mid) inn.push(S(glad([[cx - w * 0.95, top + 20], [cx - w * 0.98, onder - 4]]), T.s, 0.9, 0.6), S(glad([[cx + w * 0.95, top + 20], [cx + w * 0.98, onder - 4]]), T.d, 0.9, 0.6));
    vorm(V, 'tas-rug', lichaam, T, { sx: 3, sy: 1.4, hx: 1.2, hy: 0.8, rw: 1.4, in: inn });
    const vy0 = lerp(top, onder, 0.48), vak = glad([[cx - w * 0.7, vy0 + 2], [cx - w * 0.6, vy0], [cx + w * 0.6, vy0], [cx + w * 0.7, vy0 + 2], [cx + w * 0.74, onder - 4], [cx + w * 0.6, onder - 1, 1], [cx - w * 0.6, onder - 1, 1], [cx - w * 0.74, onder - 4]], true, 0.8);
    vorm(V, 'tas-rug', vak, T, { sx: 2, sy: 1, hx: 0.8, hy: 0.6, rw: 1, in: rits([[cx - w * 0.6, vy0 + 3], [cx + w * 0.6, vy0 + 3]], T, lod).concat(hoog ? [stiksel(glad([[cx - w * 0.66, vy0 + 1.6], [cx + w * 0.66, vy0 + 1.6]]), T.h, 0.25, 0.5)] : []) });
    trekker(V, 'tas-rug', [cx + w * 0.4, vy0 + 3], lod);
    trekker(V, 'tas-rug', [cx + w * 0.5, top + 3.6], lod);
    if (mid) { const BT = tonenStof(mix(T.b, '#000000', 0.3)); vorm(V, 'tas-rug', glad([[cx - 3, top + 0.6], [cx - 2.4, top - 3], [cx + 2.4, top - 3], [cx + 3, top + 0.6]]), BT, { sx: 0.3, sy: 0.3, lw: 0.8 }); }
  };
  TEKEN.bezorgbox = function (V, A, stuk, T, T2) {
    const lod = A.lod, mid = lod >= 1;
    const { breed, top, onder } = rugMaat(A, true);
    const P2 = T2 || null, logoKl = P2 ? P2.b : stuk.c && stuk.c.id === 'wit' ? '#1f2a44' : '#c79a2e';
    const kaal = stuk.variant && /zonder/.test(stuk.variant);
    if (A.kant === 'zij') {
      const r = A.rug, x0 = r[0] + 1, diep = 36;
      const d = glad([[x0, top, 1], [x0 - diep, top, 1], [x0 - diep, onder, 1], [x0, onder, 1]], true);
      const inn = [F(glad([[x0 - diep, top], [x0, top], [x0, top + 3], [x0 - diep, top + 3]], true), T.h, 0.6), F(glad([[x0 - diep * 0.3, top], [x0 - diep, top], [x0 - diep, onder], [x0 - diep * 0.3, onder]], true), T.s, 0.35)];
      if (mid && !kaal) inn.push(F(glad([[x0 - diep + 4, top + 10], [x0 - 4, top + 10], [x0 - 4, top + 18], [x0 - diep + 4, top + 18]], true), logoKl, 0.95));
      if (mid) inn.push(F(glad([[x0 - diep, onder - 9], [x0, onder - 9], [x0, onder - 6.6], [x0 - diep, onder - 6.6]], true), '#d8dce0', 0.9));
      vorm(V, 'tas-rug', d, T, { sx: 2.6, sy: 1.2, hx: 1, hy: 0.6, rw: 1.2, in: inn });
      const sh = A.schouder[1], BT = tonenStof('#1c1c1f');
      const pts = [[x0 - 1, top + 12], [sh[0] - 2, sh[1] - 2.6], [sh[0] + 6, sh[1] + 4], [A.borst[0] - 2, A.yS + 26], [x0 + 2, onder - 8]];
      vorm(V, 'tas-rug-band', band(pts, 5), BT, { sx: 0.6, sy: 0.4, hx: 0.3, hy: 0.3, rw: 0.4, lw: 0.9 });
      return;
    }
    const cx = A.cx, w = breed;
    const box = glad([[cx - w, top, 1], [cx + w, top, 1], [cx + w, onder, 1], [cx - w, onder, 1]], true);
    if (A.kant === 'voor') {
      vorm(V, 'tas-rug', box, T, { sx: 3, sy: 1.2, hx: 0.8, hy: 0.6, rw: 1, in: [F(glad([[cx - w, top], [cx + w, top], [cx + w, top + 3], [cx - w, top + 3]], true), T.h, 0.6), F(ellips(cx + w * 0.6, (top + onder) / 2, w * 0.4, (onder - top) * 0.45), T.s, 0.4)] });
      schouderbanden(V, A, T, lod, true);
      return;
    }
    const inn = [F(glad([[cx - w, top], [cx + w, top], [cx + w, top + 4], [cx - w, top + 4]], true), T.h, 0.6), F(glad([[cx + w * 0.55, top], [cx + w, top], [cx + w, onder], [cx + w * 0.55, onder]], true), T.s, 0.4)];
    if (mid) inn.push(S(glad([[cx - w + 1.4, top + 4], [cx - w + 1.4, onder - 1]]), T.h, 0.8, 0.5), S(glad([[cx - w, top + 4.4], [cx + w, top + 4.4]]), T.d, 0.8, 0.6));
    if (!kaal) {   // logopaneel van Snelbord: een bord met een pijl
      inn.push(F(glad([[cx - w * 0.7, top + 12], [cx + w * 0.7, top + 12], [cx + w * 0.7, top + 34], [cx - w * 0.7, top + 34]], true), logoKl, 1));
      if (mid) inn.push(F(pad().M(cx - w * 0.4, top + 23).L(cx + w * 0.2, top + 23).L(cx + w * 0.2, top + 18).L(cx + w * 0.5, top + 23.6).L(cx + w * 0.2, top + 29).L(cx + w * 0.2, top + 24.4).L(cx - w * 0.4, top + 24.4).Z().d, mix(T.b, '#ffffff', 0.85), 1));
    }
    if (mid) inn.push(F(glad([[cx - w, onder - 10], [cx + w, onder - 10], [cx + w, onder - 7], [cx - w, onder - 7]], true), '#d8dce0', 0.9), F(glad([[cx - w, onder - 10], [cx + w, onder - 10], [cx + w, onder - 9.2], [cx - w, onder - 9.2]], true), '#ffffff', 0.6));
    vorm(V, 'tas-box', box, T, { sx: 3, sy: 1.4, hx: 1.2, hy: 0.8, rw: 1.4, in: inn });
  };

  /* ---------------------------------------------------------------- in de hand ---- */
  TEKEN.sporttas = function (V, A, stuk, T, T2) {
    const lod = A.lod, mid = lod >= 1, hoog = lod >= 2, weekend = stuk.id === 'weekendtas';
    let sg = 1;
    if (A.kant !== 'zij') for (const s of [-1, 1]) if (A.arm[s].z === 1) sg = s;
    const h = A.hand[sg];
    const BT = weekend ? tonenLeer('#2a1c14') : tonenStof(mix(T.b, '#000000', 0.3));
    const laag = h.zicht === 'ver' ? 'tas-hand' : 'tas-hand';
    // handvat in de vingers; zit de hand in de zak, dan hangt de tas aan een band over de schouder
    const opSchouder = h.verborgen;
    const g = opSchouder ? A.heup[sg] : h.P(22, 0.6);
    const lang = weekend ? 100 : 90, hoogte = weekend ? 52 : 46;
    const zij = A.kant === 'zij';
    const top = g[1] + (opSchouder ? -4 : 5);
    const cx = g[0] + (opSchouder ? sg * 6 : 0);
    if (opSchouder) {
      const s = A.schouder[sg];
      lijn(V, 'tas-rug-band', glad([[s[0], s[1] - 1], [lerp(s[0], cx, 0.6) + sg * 2, lerp(s[1], top, 0.5)], [cx, top]]), BT.d, 2.6, 1, lijnB(A, 1.6));
      lijn(V, 'tas-rug-band', glad([[s[0], s[1] - 1], [lerp(s[0], cx, 0.6) + sg * 2, lerp(s[1], top, 0.5)], [cx, top]]), BT.b, 2, 1, lijnB(A, 1.2));
    }
    // voor en achter: de kopse kant (rond met een bies); zij: de lange kant met rits
    const ww = zij ? lang / 2 : hoogte * 0.58, hh = hoogte;
    const om = zij
      ? [[cx - ww, top + 4], [cx - ww + 3, top + 0.4], [cx + ww - 3, top + 0.4], [cx + ww, top + 4], [cx + ww + 0.6, top + hh - 4], [cx + ww - 2, top + hh, 1], [cx - ww + 2, top + hh, 1], [cx - ww - 0.6, top + hh - 4]]
      : [[cx - ww, top + hh * 0.45], [cx - ww * 0.8, top + 2], [cx, top], [cx + ww * 0.8, top + 2], [cx + ww, top + hh * 0.45], [cx + ww * 0.85, top + hh - 2], [cx, top + hh + 0.6], [cx - ww * 0.85, top + hh - 2]];
    const inn = [F(ellips(cx - ww * 0.4, top + hh * 0.3, ww * 0.4, hh * 0.25), T.h, 0.45), F(glad([[cx + ww * 0.2, top + 1], [cx + ww, top + hh * 0.45], [cx + ww * 0.85, top + hh - 2], [cx + ww * 0.1, top + hh]], true), T.s, 0.45)];
    if (weekend) inn.push(glans([[cx - ww * 0.6, top + hh * 0.5], [cx - ww * 0.2, top + hh * 0.3]], T, 1, 0.6));
    if (zij) {
      inn.push(...rits([[cx - ww + 2, top + 1.6], [cx + ww - 2, top + 1.6]], T, lod));
      if (T2 && mid) inn.push(F(glad([[cx - ww, top + hh * 0.55], [cx + ww, top + hh * 0.55], [cx + ww + 0.4, top + hh * 0.7], [cx - ww - 0.4, top + hh * 0.7]], true), T2.b, 0.95));
      if (mid && !weekend) inn.push(F(glad([[cx - 4, top + 6], [cx + 4, top + 6], [cx + 4, top + 10], [cx - 4, top + 10]], true), T2 ? T2.b : mix(T.b, '#ecebe6', 0.8), 0.95));
      if (hoog) inn.push(stiksel(glad([[cx - ww + 1, top + hh - 2.4], [cx + ww - 1, top + hh - 2.4]]), T.h, 0.25, 0.5));
    } else {
      if (mid) inn.push(S(glad([[cx - ww * 0.8, top + 2.6], [cx, top + 1.2], [cx + ww * 0.8, top + 2.6], [cx + ww * 0.92, top + hh * 0.45], [cx + ww * 0.78, top + hh - 2.6], [cx, top + hh - 1], [cx - ww * 0.78, top + hh - 2.6], [cx - ww * 0.92, top + hh * 0.45], [cx - ww * 0.8, top + 2.6]], false, 0.8), T.d, 0.8, 0.7));
      if (T2 && mid) inn.push(F(ellips(cx, top + hh * 0.55, ww * 0.35, hh * 0.25), T2.b, 0.9));
    }
    if (weekend && mid) {   // biljetten uit de half open rits
      const bm = '#9cc7b0';
      for (let i = 0; i < 3; i++) inn.push(F(glad([[cx - 6 + i * 4, top + 1.6], [cx - 2 + i * 4, top - 2.4 - (i % 2) * 1.4], [cx + 1 + i * 4, top - 1.6 - (i % 2)], [cx - 2.6 + i * 4, top + 2]], true), bm, 1));
    }
    // handvatten (over de hand heen) en de tas
    vorm(V, laag, glad(om, true, 0.8), T, { sx: 2.4, sy: 1.2, hx: 0.8, hy: 0.6, rw: 1, in: inn });
    if (weekend && mid) {
      const bm = tonenStof('#9cc7b0');
      for (let i = 0; i < 3; i++) vorm(V, laag, glad([[cx - 7 + i * 4.2, top + 2], [cx - 3.6 + i * 4.2, top - 3 - (i % 2) * 1.6], [cx - 0.6 + i * 4.2, top - 2 - (i % 2)], [cx - 3.4 + i * 4.2, top + 2.4]], true), bm, { sx: 0.4, sy: 0.3, hx: 0.2, hy: 0.2, rw: 0.2, lw: 0.6, in: hoog ? [S(pad().M(cx - 5 + i * 4.2, top).L(cx - 3 + i * 4.2, top - 1.6).d, '#4a7a60', 0.3, 0.8)] : [] });
    }
    if (!opSchouder) {
      const hv = glad([[cx - (zij ? 8 : 3), top + 1], [cx - (zij ? 5 : 2), g[1] - 1.6], [cx + (zij ? 5 : 2), g[1] - 1.6], [cx + (zij ? 8 : 3), top + 1]]);
      lijn(V, 'handschoen', hv, BT.d, 2.2, 1, lijnB(A, 1.4));
      lijn(V, 'handschoen', hv, BT.b, 1.6, 1, lijnB(A, 1.1));
    }
  };

  const uit = { teken, snitten: SNITTEN };
  if (Snit && Snit.zet) Snit.zet('tas', uit);
  if (NODE) module.exports = uit;
  else wortel.OW.Persoon.snitB.tas = uit;
}(typeof globalThis !== 'undefined' ? globalThis : this));
