/* De man: kleermaker boven (PC6, 18 december). Alles op de plekken bovenlijf, jas en overjas.
 *
 * Snitten (namen zoals in de catalogus):
 *   bovenlijf  tee hemd sweater longsleeve hoodie polo tracktop overhemd col
 *   jas        jack bomber donsjas bodywarmer leer colbert parka gilet
 *   overjas    overjas trench leer-lang
 * Binnen een snit kiest het stuk-id de variant (zhoodie, kasjmiertrui, zwarthemd, designer, velours, spijkerjack, suede, windjack,
 * kadedons, tweed, krijtjas, smoking, clubjas, pakjas, kroko, zijdegilet, caban, bontkraag, regenjas, kasjmier).
 *
 * Elke snit meldt zich aan bij het register van PC5: OW.Man.snit(naam, { plek, laag, voor, zij, arm, eerst }) (zonder register: OW.Man.wachtrij).
 * `voor` tekent romp en kraag (met m.kant === 'achter' de rug), `zij` de romp van opzij, `arm(ctx, m, stuk, s)` één mouw in elk
 * aanzicht, `eerst` wat achter de nek en tussen de benen ligt (capuchon, achterpand van een lange jas).
 *
 * m: de context van de man (zoals c in man-kern.js): m.a (ankers), m.L (maten van de leeftijd), m.trap, m.huid, m.fijn, m.handen,
 *    m.onder (optioneel: stukken die eronder liggen). Alles hangt aan de ankers; niets aan vaste getallen buiten de ankers.
 * stuk: { id, c, c2, mat, pat } uit Catalogus.stukken (c is {id, c: hex}, een hex of een kleurnaam).
 *
 * Stof: leer glanst langs de plooien, wol is mat, katoen kreukt, nylon heeft een brede zachte glans, denim heeft stiksel.
 * Een jas valt open of dicht over wat eronder zit; voor de man van vijftig en zestig is alles ruimer bij buik en schouders.
 */
(function (wortel) {
  'use strict';
  const OW = wortel.OW = wortel.OW || {};
  const Man = OW.Man = OW.Man || {};
  const R = (s) => (s > 0 ? 'l' : 'r');
  let K = null;                                   // Man.k, pas bij het tekenen (laadvolgorde)
  const k = () => K || (K = Man.k);

  /* ================================================================ kleur en stof ==== */
  const STOF = {
    wit: '#ecebe6', zwart: '#1c1c1f', grijs: '#7c7f84', marine: '#1f2a44', olijf: '#5b5f32', bordeaux: '#5e1d2a', antraciet: '#3a3d42',
    flessengroen: '#1f4a35', kameel: '#a8865a', lichtblauw: '#8fb0d4', grijsblauw: '#6b7a8f', petrol: '#1f5a63', room: '#e6dcc4',
    goud: '#c9a54a', blauw: '#2f5596', bruin: '#5a3b26', cognac: '#94562b', lichtgrijs: '#b9bbbe', zilver: '#b8bcc2',
  };
  function hexVan(x, std) {
    if (!x) return std;
    if (typeof x === 'object') return hexVan(x.c || x.id, std);
    if (x[0] === '#') return x;
    const P = OW.Persoon;
    if (P && P.STOF && P.STOF[x]) return P.STOF[x].c;
    return STOF[x] || std;
  }
  // ingetogen: iets minder verzadigd, iets donkerder; wit blijft wit maar niet fel
  const INGETOGEN = new Map();
  function ingetogen(h) {
    if (INGETOGEN.has(h)) return INGETOGEN.get(h);
    const { mix, verzadig } = k();
    const v = mix(verzadig(h, 0.82), '#15171b', 0.07);
    INGETOGEN.set(h, v); return v;
  }
  // materiaal per stof: glans (licht), rand (koele rand), plooi (hoe sterk plooien), mat (geen hoogglans)
  const MAT = {
    katoen: { glans: 0, rand: 1.8, plooi: 1, boven: 0.08 },
    jersey: { glans: 0, rand: 1.6, plooi: 0.8, boven: 0.08 },
    wol: { glans: 0, rand: 1.2, plooi: 0.55, boven: 0.05, onder: 0.26 },
    brei: { glans: 0, rand: 1.2, plooi: 0.6, boven: 0.05 },
    leer: { glans: 1, rand: 2.8, plooi: 1.2, boven: 0.12 },
    kroko: { glans: 1, rand: 2.8, plooi: 0.8, boven: 0.12 },
    suede: { glans: 0, rand: 1, plooi: 0.7, boven: 0.04, onder: 0.3 },
    nylon: { glans: 0.5, rand: 2.4, plooi: 1.1, boven: 0.1 },
    denim: { glans: 0, rand: 1.8, plooi: 0.9, boven: 0.08 },
    velours: { glans: 0.45, rand: 2.6, plooi: 0.8, boven: 0.1 },
    zijde: { glans: 0.75, rand: 2.4, plooi: 1, boven: 0.14 },
    fluweel: { glans: 0.3, rand: 3, plooi: 0.6, boven: 0.06, onder: 0.3 },
    satijn: { glans: 0.9, rand: 2.4, plooi: 0.6, boven: 0.16 },
  };
  function stof(stuk, std, mat, m) {
    const s = stuk || {};
    let ruw = hexVan(s.c, std);
    if (m && m.ver) ruw = k().donker(ruw, 0.32);
    let mt = mat;
    if (s.mat === 'leer') mt = s.id === 'kroko' ? 'kroko' : 'leer';
    else if (s.mat === 'suède') mt = 'suede';
    else if (s.mat === 'glans') mt = 'nylon';
    const M = MAT[mt] || MAT.katoen;
    const b = ingetogen(ruw);
    const t = k().tonen(b, { glans: M.glans });
    return { b, t, M, mat: mt, c2: s.c2 ? ingetogen(hexVan(s.c2, '#888888')) : null, pat: s.pat || null, id: s.id || '', ruw };
  }
  // een tweede, lichtere of donkerdere toon van dezelfde stof (kraag, voering)
  const toon = (S, f) => k().tonen(f > 0 ? k().licht(S.b, f) : k().donker(S.b, -f), { glans: S.M.glans });

  /* ================================================================ maten ==== */
  const nekB = (m) => (Man.hoofdOud ? Man.hoofdOud(m).nek : (m.L.nek || 22) + 2);
  const buik = (m) => m.L.buik || 0;
  function ankersVoor(m) { const a = m.a; return a && a.schouder && a.schouder.l ? a : Man.ankers(m.L, 'voor'); }
  function ankersZij(m) { const a = m.a; return a && a.kant === 'zij' ? a : Man.ankers(m.L, 'zij'); }
  const fijn = (m) => (m.fijn == null ? 2 : m.fijn);
  // ingestopt hemd: de zoom valt net over de broeksband (PC7: OW.Man.onder.bandTop(m), y in rust)
  const ingestopt = (m) => { try { const y = Man.onder && Man.onder.bandTop ? Man.onder.bandTop(m) : null; return y > 300 && y < 360 ? y + 6 : 384; } catch (e) { return 384; } };

  /* ================================================================ paden van voren ==== */
  // Romp: van de halsrand over de schouders naar de zoom (gesloten pad, gespiegeld). o:
  //   e ruimte, hals (halve breedte halsrand), halsY, halsMidden (diepte midden), pad (schoudervulling), zoom, zoomB, zoomMidden,
  //   taille (+ ruimer, − getailleerd), uitloop (wijder naar de zoom, lange jassen), blouse (stof bolt boven een boord)
  function rompV(a, o) {
    const b = a.b, e = o.e || 0, sy = a.schouder.l[1];
    const nk = o.hals, hy = o.halsY || 112, zoom = o.zoom;
    // de schouderlijn van het lijf (PC5, rompPad): aflopend over de monnikskapspier, dan de ronde deltaspier. Een colbert of
    // overjas (pad) maakt de helling rechter en het schouderpunt iets voller, maar nooit een punt boven die lijn.
    // Precies de schouderlijn van het lijf (PC5, Man.kleding.rompPad) met een vaste, kleine marge eS: de jas volgt de helling van
    // de kraag naar het schouderpunt en komt daar hooguit een paar eenheden buiten het lijf. Alleen onder de oksel mag hij ruim zijn.
    const pd = o.pad || 0, bn = b.nek, eS = Math.min(e, 3) + pd * 0.25, Sx = Math.abs(a.schouder.l[0]);
    // ... en net over de koepel van de schouder (a.schouder): de stof ligt erop, de mouwnaad zit op het schouderpunt (schouderLap)
    const half = [[nk, hy], [Math.max(nk + 2, bn + 14), Math.max(hy + 2, 112 + 9 - eS * 0.6)], [bn + 34, sy - 9 - eS * 0.35],
      [Sx - 1, sy - 11.5 - eS * 0.15], [Sx + 9 + eS * 0.4, sy - 5 - pd * 0.1], [Sx + 15 + eS * 0.6, sy + 10], [b.schouder + eS * 0.8, sy + 30]];
    half.push([b.borst + e + 2, 206], [b.borst + e + 1, 250]);
    const tx = b.taille + e + (o.taille || 0);
    if (zoom > 300) half.push([Math.min(b.borst + e + 1, tx + 2), 316]);
    if (o.blouse) half.push([b.heup + e + o.blouse, zoom - 22]);
    else {
      if (zoom > 396) half.push([b.heup + e + (o.uitloop || 0) * 0.15, 392]);
      if (zoom > 470) half.push([b.heup + e + (o.uitloop || 0) * 0.55, 470]);
    }
    const zb = o.zoomB != null ? o.zoomB : b.heup + e + (o.uitloop || 0);
    half.push([zb, zoom - 5], [zb - 0.6, zoom, 1]);
    const pts = half.concat([[0, zoom + (o.zoomMidden || 0)]], half.slice().reverse().map((q) => [-q[0], q[1], q[2]]));
    pts.push([0, o.halsMidden != null ? o.halsMidden : hy + 16]);
    return k().glad(pts, false, 1);
  }
  // Een buis langs een keten punten met halve breedtes w; geeft het pad en de randen (links/rechts per punt).
  function buis(pts, w, o) {
    o = o || {};
    const n = pts.length, L = [], Rr = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
      let dx = c[0] - a[0], dy = c[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const nx = -dy, ny = dx;
      L.push([p[0] + nx * w[i], p[1] + ny * w[i]]); Rr.push([p[0] - nx * w[i], p[1] - ny * w[i]]);
    }
    const eind = [L[n - 1].concat(1), Rr[n - 1].concat(1)];
    const p0 = pts[0], p1 = pts[1];
    const d0 = [p0[0] - p1[0], p0[1] - p1[1]], l0 = Math.hypot(d0[0], d0[1]) || 1;
    const top = [p0[0] + d0[0] / l0 * w[0] * (o.kap == null ? 0.7 : o.kap) + (o.kapX || 0), p0[1] + d0[1] / l0 * w[0] * (o.kap == null ? 0.7 : o.kap)];
    const ptsAll = [top].concat(L.slice(0, n - 1), eind, Rr.slice(0, n - 1).reverse());
    const p = k().glad(ptsAll, false, 1);
    p.L = L; p.R = Rr; p.as = pts;
    return p;
  }
  // Mouw van voren langs schouder → elleboog → pols. o: e, lang (voorbij de pols), kort (eind op de bovenarm, 0..1), manchet (halve breedte
  // aan het eind), bol (ruimte in de bovenarm), pad (schoudervulling).
  // Mouw van voren langs schouder → elleboog → pols, op de manier van het lijf (PC5, mouwPad): een koepel die smal begint
  // 8 boven het schoudergewricht, op zijn breedst een handbreedte lager (de deltaspier), een lichte buiging bij de elleboog en
  // een mouw die naar de pols versmalt. Buiten- en binnenkant verschillen. p.as = de as, p.L/p.R = de twee randen.
  function mouwPunten(pts, wa, wb, kop) {
    const B = Man.kleding.buisPunten(pts, wa, wb, { kopBegin: kop });
    const p = Man.kleding.buis(pts, wa, wb, { kopBegin: kop });
    p.as = pts; p.L = B.A.map((v) => [v[0], v[1]]); p.R = B.B.map((v) => [v[0], v[1]]);
    return p;
  }
  function mouwV(a, m, s, o) {
    const b = a.b, e = o.e || 0, S = a.schouder[R(s)], E = a.elleboog[R(s)], W = a.pols[R(s)], B = buik(m);
    const pd = o.pad || 0, bol = o.bol || 0;
    const d0 = Math.hypot(E[0] - S[0], E[1] - S[1]) || 1, u = [(E[0] - S[0]) / d0, (E[1] - S[1]) / d0];
    const T = [S[0] - u[0] * 8, S[1] - u[1] * 8], D = [S[0] + u[0] * 22, S[1] + u[1] * 22];
    const P = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const kop = 3;
    const wW = o.manchet != null ? o.manchet : b.pols + 1.5 + e * 0.3;
    // de blote arm van PC5 (armHuid) plus een vaste marge: hooguit 3 op de schouder, 4 bij de elleboog; de bol van een bomber of
    // donsjas zit alleen in de bovenarm (punt 2), niet op de schouder
    const eA = Math.min(e, 2.6) + pd * 0.2;
    const buiten = [b.bovenarm * 0.55 + 0.6 + eA * 0.4, b.bovenarm + 1 + eA, b.bovenarm - 2 + eA + bol * 0.8, b.onderarm + 1 + eA + Math.min(bol, 2) * 0.3, (b.onderarm + b.pols) / 2 + 0.5 + eA * 0.8, Math.max(wW, b.pols + 1)];
    // binnen nooit smaller dan de blote arm, anders kijkt de huid tussen mouw en romp door
    const binnen = [b.bovenarm * 0.55 + 0.6 + eA * 0.3, b.bovenarm + 1 + eA * 0.8, b.bovenarm - 2 + eA * 0.8 + bol * 0.5, b.onderarm + 1 + eA * 0.8, (b.onderarm + b.pols) / 2 + 0.5 + eA * 0.6, Math.max(wW - 1, b.pols + 0.8)];
    const wa = (v) => (s > 0 ? buiten : binnen).slice(0, v), wb = (v) => (s > 0 ? binnen : buiten).slice(0, v);
    if (o.kort) {
      const eindY = S[1] + 40 + o.kort * 50, t = Math.min(0.9, (eindY - S[1]) / (E[1] - S[1]));
      const ein = P(S, E, t), wd = o.wijd || 2;
      return mouwPunten([T, D, ein], [buiten[0], buiten[1], buiten[1] + wd].map((v, i) => (s > 0 ? v : [binnen[0], binnen[1], binnen[1] + wd][i])),
        [binnen[0], binnen[1], binnen[1] + wd].map((v, i) => (s > 0 ? v : [buiten[0], buiten[1], buiten[1] + wd][i])), kop);
    }
    // lichte buiging: hangt de onderarm, dan de elleboog iets naar buiten, de onderarm terug naar de pols
    const hangt = W[1] > E[1] + 40, bu = hangt ? 1.2 : 0;
    const lang = (o.lang || 0) + (m.handVorm && m.handVorm[R(s)] === 'zak' ? 5 : 0);
    const dw = Math.hypot(W[0] - E[0], W[1] - E[1]) || 1, Wx = [W[0] + (W[0] - E[0]) / dw * lang, W[1] + (W[1] - E[1]) / dw * lang];
    const Ee = [E[0] + bu * s, E[1]], Fm = P(E, Wx, 0.5);
    return mouwPunten([T, D, P(S, E, 0.6), Ee, [Fm[0] + bu * 0.3 * s, Fm[1]], Wx], wa(6), wb(6), kop);
  }

  /* ================================================================ paden van opzij ==== */
  // Romp van opzij (hij kijkt naar links, x = diepte, voor < 0). o: e, zoom, halsX, halsY, zoomVoor, zoomAchter, blouse.
  function rompZ(a, m, o) {
    const L = m.L, e = o.e || 0, z = o.zoom, bk = buik(m), v = L.val || 0;
    const voor = o.zoomVoor != null ? o.zoomVoor : -38 - e - bk * 10 - (o.uitloop || 0) * 0.5;
    const ach = o.zoomAchter != null ? o.zoomAchter : 40 + e + (o.uitloop || 0) * 0.5;
    const pts = [
      [o.halsX != null ? o.halsX : -14, o.halsY || 118], [-30 - e, 138], [-44 - e - bk, 170], [-49 - e - bk * 2, 204], [-44 - e - bk * 6, 250], [-38 - e - bk * 12 + (o.taille || 0), 318]];
    if (o.blouse) pts.push([-40 - e - bk * 12 - o.blouse, z - 20]);
    else if (z > 400) pts.push([-38 - e - bk * 11 - (o.uitloop || 0) * 0.2, 400]);
    pts.push([voor, z - 2], [voor + 1, z, 1], [ach, z, 1]);
    if (z > 400) pts.push([ach - 2, z - 60], [34 + e, 400]);
    else if (o.blouse) pts.push([40 + e + o.blouse, z - 20]);
    else pts.push([38 + e, z - 30]);
    pts.push([32 + e, 320], [38 + e + v * 0.4, 262], [45 + e + v, 200], [43 + e + v * 1.2, 156], [36 + v, 132], [28 + v * 0.5, (o.halsY || 116) - 4]);
    return k().glad(pts, false, 1);
  }
  const pt = (v, s) => (v && v.l ? v[R(s || 1)] : v);   // van opzij is een anker ook zelf een punt (de nabije kant) met .l en .r
  function mouwZ(a, m, o, s) {
    const e = o.e || 0, S = pt(a.schouder, s), E = pt(a.elleboog, s), W = pt(a.pols, s), B = buik(m), bol = o.bol || 0, pd = o.pad || 0;
    const P = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const d0 = Math.hypot(E[0] - S[0], E[1] - S[1]) || 1, u = [(E[0] - S[0]) / d0, (E[1] - S[1]) / d0];
    const T = [S[0] - u[0] * 8, S[1] - u[1] * 8], D = [S[0] + u[0] * 22, S[1] + u[1] * 22];
    const ba = 18.5 + B * 1.2, wW = o.manchet != null ? o.manchet : 12 + e * 0.3;
    const eA = Math.min(e, 2.6) + pd * 0.2;
    const wa = [ba * 0.6 + eA * 0.5, ba + 3 + eA, ba + 1 + eA + bol * 0.8, 18 + eA, 15 + eA * 0.8, wW];
    const wb = [ba * 0.55 + 0.8 + eA * 0.4, ba + 1.5 + eA * 0.8, ba - 1 + eA * 0.8 + bol * 0.5, 17.5 + eA * 0.8, 14 + eA * 0.6, wW - 0.5];
    if (o.kort) {
      const t = Math.min(0.9, (40 + o.kort * 50) / d0), wd = o.wijd || 2;
      return mouwPunten([T, D, P(S, E, t)], [wa[0], wa[1], wa[1] + wd], [wb[0], wb[1], wb[1] + wd], 3);
    }
    const lang = (o.lang || 0) + (m.handVorm && m.handVorm[R(s)] === 'zak' ? 5 : 0);
    const dw = Math.hypot(W[0] - E[0], W[1] - E[1]) || 1, Wx = [W[0] + (W[0] - E[0]) / dw * lang, W[1] + (W[1] - E[1]) / dw * lang];
    return mouwPunten([T, D, P(S, E, 0.6), E, P(E, Wx, 0.5), Wx], wa, wb, 3);
  }

  /* ================================================================ tekenen ==== */
  function vlakMet(ctx, pad, S, o) {
    o = o || {};
    const { vorm } = k();
    vorm(ctx, pad, S.t, Object.assign({ kern: 0.74, rand: S.M.rand, boven: S.M.boven, onder: S.M.onder, lijn: 1 }, o));
  }
  // met een uitsparing (open jas, armsgat): knip, teken, en trek de omtrek zonder de lijn over de opening
  function vlakMetGat(ctx, pad, gat, S, o) {
    const g = new Path2D(); g.addPath(pad); g.addPath(gat);
    ctx.save(); ctx.clip(g, 'evenodd');
    vlakMet(ctx, pad, S, Object.assign({}, o, { lijn: 0 }));
    ctx.restore();
    const r = new Path2D(); r.rect(-500, -200, 1000, 1200); r.addPath(gat);
    ctx.save(); ctx.clip(r, 'evenodd'); k().omtrek(ctx, pad, S.t.k, 1, 0.85); ctx.restore();
  }
  // plooi: een diepe lijn met een lichte rug erboven. Leer krijgt een harde glanslijn langs de rug.
  // B4 (tekentijd): onder een jas met mouwen (metZicht) slaan de kleine details over wat je toch niet ziet: een plooi, naad,
  // knoop of zak die helemaal buiten de opening van de jas, onder de zoom en de hals valt. Gemeten op punten langs het detail.
  let ZICHT = null;
  function zichtbaar(pts, r) {
    if (!ZICHT) return true;
    const g = klad(), m = r || 0;
    const ziet = (x, y) => ZICHT.every((p) => g.isPointInPath(p, x, y) || (m && (g.isPointInPath(p, x + m, y) || g.isPointInPath(p, x - m, y) || g.isPointInPath(p, x, y + m) || g.isPointInPath(p, x, y - m))));
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      if (ziet(a[0], a[1])) return true;
      if (b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4); for (let j = 1; j < n; j++) if (ziet(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n)) return true; }
    }
    return false;
  }
  function plooi(g, pts, S, a, w) {
    if (ZICHT && !zichtbaar(pts, (w || 1.8) * 1.5)) return;
    const { zachtLijn, lijnPad, mix } = k();
    const p = lijnPad(pts), sterk = (a || 0.45) * S.M.plooi, b = w || 1.8;
    zachtLijn(g, p, S.t.d, sterk, b, b * 0.8);
    const q = lijnPad(pts.map((v) => [v[0] - 0.9, v[1] - 1.8]));
    const glans = S.M.glans > 0.6 ? mix(S.t.l, '#ffffff', 0.4) : S.t.l;
    zachtLijn(g, q, glans, sterk * (S.M.glans > 0.6 ? 0.55 : 0.45), b * 0.7, b * (S.M.glans > 0.6 ? 0.5 : 0.6));
  }
  function naad(g, pts, S, a, stiksel) {
    if (ZICHT && !zichtbaar(pts, 2)) return;
    const { lijnPad, lijn, mix } = k();
    const p = lijnPad(pts);
    lijn(g, p, S.t.d, 0.7, (a || 0.5));
    lijn(g, lijnPad(pts.map((v) => [v[0] - 0.7, v[1] - 0.5])), S.t.l, 0.45, (a || 0.5) * 0.45);
    if (stiksel) {
      g.save(); g.setLineDash([1.8, 1.4]);
      lijn(g, lijnPad(pts.map((v) => [v[0] + 1.6, v[1]])), stiksel === true ? mix(S.t.l, '#c8a060', 0.5) : stiksel, 0.5, 0.7, 'butt');
      g.restore();
    }
  }
  function rits(g, pts, S, a, metaal) {
    const { lijnPad, lijn } = k();
    const p = lijnPad(pts);
    lijn(g, p, S.t.d, 2.2, a || 0.8);
    g.save(); g.setLineDash([0.9, 0.9]);
    lijn(g, p, metaal || '#8f8c86', 1.1, (a || 0.8) * 0.85, 'butt');
    g.restore();
  }
  function trekker(g, x, y, s) {
    const { vlak, glad } = k();
    vlak(g, glad([[x - 1.6 * s, y], [x + 1.6 * s, y], [x + 1.2 * s, y + 9, 1], [x - 1.2 * s, y + 9, 1]], false, 1), '#a9a59d', 0.95);
    vlak(g, k().ellips(x - 0.4, y + 2, 0.6, 2.4), '#ffffff', 0.4);
  }
  function knoop(g, x, y, r, kleur, licht) {
    if (ZICHT && !zichtbaar([[x, y]], r + 1)) return;
    const { vlak, ellips, mix, omtrek } = k();
    vlak(g, ellips(x + 0.4, y + 0.6, r, r * 0.95), '#000000', 0.35);
    vlak(g, ellips(x, y, r, r * 0.95), kleur);
    vlak(g, ellips(x - r * 0.35, y - r * 0.35, r * 0.4, r * 0.3), licht || mix(kleur, '#ffffff', 0.45), 0.7);
    if (r > 1.8) omtrek(g, ellips(x, y, r, r * 0.95), mix(kleur, '#000000', 0.5), 0.6, 0.6);
  }
  // geribde band tussen twee lijnen (boord): pad + verticale ribbels
  function ribBand(g, pad, S, x0, x1, y0, y1, stap) {
    const { vlak, lijn, lijnPad } = k();
    g.save(); g.clip(pad);
    vlak(g, pad, S.t.s, 0.45);
    for (let x = x0; x < x1; x += stap || 2.4) lijn(g, lijnPad([[x, y0], [x, y1]]), S.t.d, 0.6, 0.5);
    lijn(g, lijnPad([[x0, y0 + 0.5], [x1, y0 + 0.5]]), S.t.d, 0.8, 0.6);
    g.restore();
  }
  // een zak waar een hand in kan: de opening als een donkere spleet met een lichte lip erboven
  function zakSpleet(g, pts, S, diep) {
    if (ZICHT && !zichtbaar(pts, 3)) return;
    const { zachtLijn, lijnPad } = k();
    zachtLijn(g, lijnPad(pts), '#000000', 0.55 * (diep || 1), 2.2, 1);
    zachtLijn(g, lijnPad(pts), S.t.d, 0.8, 1.2, 0.3);
    zachtLijn(g, lijnPad(pts.map((v) => [v[0] - 0.4, v[1] - 1.6])), S.t.l, 0.5, 0.9, 0.4);
  }
  // schaduw die een kraag of jas op wat eronder werpt
  function slag(g, pts, a, w) { if (ZICHT && !zichtbaar(pts, (w || 3) * 1.5)) return; k().zachtLijn(g, k().lijnPad(pts), '#000000', a, w || 3, (w || 3) * 0.9); }

  /* ---------------------------------------------------------------- patronen ---- */
  function patroon(g, S, kader, m) {
    if (!S.pat && S.mat !== 'kroko' && !S.id.match(/^(designer|zijdegilet|tweed|krijtjas)$/)) return;
    const { lijn, lijnPad, rgba, mix, rng } = k();
    const [x0, y0, x1, y1] = kader, f = fijn(m);
    const r = rng(0x3c1 + S.id.length * 17);
    if (S.pat === 'krijtstreep') {
      const kl = S.c2 || '#b9bbbe';
      for (let x = x0 + 3; x < x1; x += 7) lijn(g, lijnPad([[x, y0], [x + 0.4, y1]]), kl, Math.max(0.5, 0.8 / Math.max(1, f / 2)), f < 1.2 ? 0.12 : 0.28);
      return;
    }
    if (S.pat === 'tweed' || S.pat === 'visgraat') {
      const kl = S.c2 || '#a8865a';
      if (S.pat === 'visgraat' && f >= 1.2) {
        for (let x = x0; x < x1; x += 5) for (let y = y0; y < y1; y += 4) lijn(g, lijnPad([[x, y], [x + 2.5, y + ((x / 5 | 0) % 2 ? 2 : -2)]]), kl, 0.45, 0.22);
      }
      const n = Math.min(2600, ((x1 - x0) * (y1 - y0)) / 22 * Math.min(1, f / 2));
      for (let i = 0; i < n; i++) {
        const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0);
        g.fillStyle = rgba(r() < 0.5 ? kl : S.t.d, 0.25 + r() * 0.25); g.fillRect(x, y, 1.1, 0.7);
      }
      return;
    }
    if (S.mat === 'kroko') {
      if (f < 1.1) return;
      for (let y = y0, j = 0; y < y1; y += 4.6, j++) for (let x = x0 + (j % 2) * 2.5 + r() * 2; x < x1; x += 4 + r() * 3) {
        const w = 3.4 + r() * 2.2, h = 3.6 + r() * 0.8;
        g.strokeStyle = rgba('#000000', 0.35); g.lineWidth = 0.5;
        g.beginPath(); g.rect(x, y, w, h); g.stroke();
        g.fillStyle = rgba(S.t.l, 0.04 + r() * 0.08); g.fillRect(x + 0.6, y + 0.6, w - 1.2, h * 0.4);
      }
      return;
    }
    if (S.id === 'designer') {
      const kl = S.c2 || '#c9a54a';
      for (let y = y0; y < y1; y += 22) for (let x = x0 + ((y / 22 | 0) % 2) * 11; x < x1; x += 22) {
        g.save(); g.translate(x, y);
        for (const [cx, cy, rr, a0] of [[0, 0, 5, 0], [5, 4, 3, 2], [-5, 4, 3, 1], [0, 8, 2, 3.5]]) {
          g.beginPath(); g.arc(cx, cy, rr, a0, a0 + 4.2); g.strokeStyle = rgba(kl, 0.75); g.lineWidth = 1; g.stroke();
        }
        g.fillStyle = rgba(mix(kl, '#ffffff', 0.2), 0.7); g.fillRect(-0.8, 3.2, 1.6, 1.6);
        g.restore();
      }
      return;
    }
    if (S.id === 'zijdegilet') {
      for (let y = y0; y < y1; y += 9) for (let x = x0 + ((y / 9 | 0) % 2) * 4.5; x < x1; x += 9) {
        const p = k().glad([[x, y - 3, 1], [x + 2.4, y, 1], [x, y + 3, 1], [x - 2.4, y, 1]], false, 1);
        g.fillStyle = rgba(S.t.l, 0.22); g.fill(p);
      }
    }
  }

  /* ================================================================ onderdelen van voren ==== */
  // kraag van een overhemd of polo: twee punten die op de borst liggen; open = hoe ver de hals open staat
  function hemdKraag(ctx, m, a, S, o) {
    const nk = o.nk, hy = o.hy;
    const { glad, zachtLijn, lijnPad } = k();
    for (const s of [-1, 1]) {
      const stand = glad([[s * (nk - 3), hy - 14], [s * (nk + 2), hy - 11], [s * (nk + 4), hy + 2], [s * (nk + 1), hy + 4], [s * (nk - 2), hy - 6]], false, 1);
      vlakMet(ctx, stand, { t: toon(S, -0.12), M: S.M }, { kern: s > 0 ? 0.3 : 0.9, rand: 0, lijn: 0.8 });
      const punt = o.punt || 30;
      const kr = glad([[s * (nk - 2), hy - 12], [s * (nk + 3), hy - 9], [s * (nk + 7), hy + 4], [s * (nk + 6 + (o.wijd || 0)), hy + punt, 1], [s * (o.open ? 9 : 3), hy + punt * 0.6 + (o.open ? 8 : 0)], [s * (nk - 3), hy + 4]], false, 1);
      vlakMet(ctx, kr, S, { kern: s > 0 ? 0.35 : 0.9, rand: 0, boven: 0.3, lijn: 0.9, binnen: (g) => {
        zachtLijn(g, lijnPad([[s * (nk + 1), hy - 4], [s * (nk + 6), hy + 10]]), S.t.d, 0.25, 1.2, 1.2);
      } });
      slag(ctx, [[s * (nk + 12), hy + 6], [s * (nk + 7 + (o.wijd || 0)), hy + punt + 2]], 0.35, 2.4);
    }
  }
  // V van huid in een open hals
  function halsV(ctx, m, a, nk, top, diep) {
    const T = Man.huidTonen ? Man.huidTonen(m) : m.huid;
    const { glad, vorm, zachtVlak, ellips } = k();
    const v = glad([[-nk + 3, top], [nk - 3, top], [nk * 0.4, top + (diep - top) * 0.6], [0, diep], [-nk * 0.4, top + (diep - top) * 0.6]], false, 1);
    vorm(ctx, v, T, { kern: 0.62, rand: 0, lijn: 0, binnen: (g, t) => { zachtVlak(g, ellips(0, top + 4, nk, 10), t.d, 0.7, 5); zachtVlak(g, ellips(3, diep - 6, 5, 10), t.s, 0.4, 4); } });
  }
  // Revers en kraag van een colbert of jas (één kant). o: nk, hy, breed (revers), breuk [x, y] (waar de revers ophoudt), gorge (y van de inkeping),
  // piek (puntrevers), sjaal (ronde revers), kraag (hoogte kraag in de nek)
  let DICHT = false;                 // de jas die nu getekend wordt valt dicht (niets eronder)
  function revers(ctx, m, s, S, o) {
    const { glad, zachtLijn, lijnPad, zachtVlak, ellips, mix } = k();
    const nk = o.nk, hy = o.hy, br = DICHT ? o.breed * 0.75 : o.breed, g0 = o.gorge;
    // dicht: de revers liggen hoog en kort tegen elkaar, de breuk op de borst vlak onder de hals
    const [bx, by] = DICHT ? [1.5, Math.min(o.breuk[1], g0 + 46)] : o.breuk;
    // kraag die om de nek staat en op de schouder ligt
    const kr = glad([[s * (nk - 6), hy - 16], [s * (nk + 4), hy - 14], [s * (nk + 9), hy - 4], [s * (nk + br * 0.55), hy + 6], [s * (nk + br * 0.5 + 2), g0], [s * (nk + 2), g0 + 6], [s * (nk - 2), hy + 6]], false, 1);
    vlakMet(ctx, kr, S, { kern: s > 0 ? 0.4 : 0.88, rand: 1, boven: 0.25, lijn: 0.9 });
    let pts;
    if (o.sjaal) pts = [[s * (nk + 1), hy], [s * (nk + br * 0.7), hy + 18], [s * (nk + br * 0.85), g0 + 30], [s * (bx + br * 0.4), (g0 + by) / 2 + 20], [s * bx, by, 1], [s * (nk - 3), hy + 34]];
    else if (o.piek) pts = [[s * (nk + 2), g0 + 4], [s * (nk + br + 2), g0 + 1, 1], [s * (nk + br), g0 + 10], [s * (nk + br * 0.9), g0 + 22], [s * bx, by, 1], [s * (nk - 3), hy + 34], [s * (nk - 1), hy + 8]];
    else pts = [[s * (nk + br * 0.5 - 2), g0 + 3], [s * (nk + br), g0 + 0.5, 1], [s * (nk + br + 1), g0 + 8], [s * (nk + br * 0.8), g0 + 30], [s * bx, by, 1], [s * (nk - 3), hy + 34], [s * (nk - 1), hy + 8]];
    const rev = glad(pts, false, 1);
    const RS = o.satijn ? { t: k().tonen(S.b, { glans: 0.9 }), M: MAT.satijn } : S;
    vlakMet(ctx, rev, RS, { kern: s > 0 ? 0.42 : 0.86, rand: S.M.rand * 0.6, boven: 0.22, as: 0.35 * s, lijn: 0.9, binnen: (g, t) => {
      // de rol van de revers: licht langs de vouw, schaduw eronder
      zachtLijn(g, lijnPad([[s * (nk + br * 0.6), g0 + 12], [s * (bx + br * 0.3), (g0 + by) / 2], [s * (bx + 2), by - 10]]), RS.M.glans > 0.5 ? mix(t.l, '#ffffff', 0.35) : t.l, s < 0 ? 0.55 : 0.25, 2.4, 2);
      if (o.knoopsgat) zachtLijn(g, lijnPad([[s * (nk + br * 0.45), g0 + 12], [s * (nk + br * 0.7), g0 + 10]]), t.d, 0.6, 0.8, 0.3);
      if (o.speld) zachtVlak(g, ellips(s * (nk + br * 0.6), g0 + 14, 1.6, 1.6), '#c9a54a', 0.8, 0.4);
    } });
    // de revers werpt een schaduw op de romp
    slag(ctx, [[s * (nk + br + 1), g0 + 10], [s * (nk + br * 0.8), g0 + 32], [s * (bx + 3), by]], 0.35, 2.6);
  }
  // Mouw tekenen met stof, elleboogplooien en een eind (manchet). o.eind: 'rib' | 'zoom' | 'manchet' | 'knopen' | 'elastiek' | 'open'
  // Knippad dat de bol van de mouw onder de schouderlijn van de romp houdt (alleen als de arm hangt), zodat de mouw
  // in de schouder overloopt in plaats van er als een worst bovenop te staan.
  function schouderKnip(ctx, m, a, s, o) {
    const r = a.rust || a, S = a.schouder[R(s)], E = a.elleboog[R(s)];
    if (E[1] < S[1] + 90 || m.kant === 'zij') return false;
    const b = r.b, sy = r.schouder.l[1], nk = nekB(m) + 4, hy = 112;
    const sw = b.schouder - 9 + (o.e || 0) * 1.1 + (o.pad || 0) + 1;
    const pts = [];
    for (let x = nk + 4; x <= sw + 34; x += 4) {
      const y = (x <= sw ? hy + (sy - 8 - hy) * Math.pow((x - nk) / (sw - nk), 0.75) : sy - 8 + (x - sw) * (x - sw) * 0.09) - 3;
      pts.push([x * s, y]);
    }
    const zone = new Path2D();
    zone.moveTo(pts[0][0], -200);
    for (const q of pts) zone.lineTo(q[0], q[1]);
    zone.lineTo(pts[pts.length - 1][0], -200); zone.closePath();
    const knip = new Path2D(); knip.rect(-1000, -1000, 2000, 3000); knip.addPath(zone);
    ctx.save(); ctx.clip(knip, 'evenodd');
    return true;
  }
  function mouwTeken(ctx, m, a, s, S, o) {
    const p = mouwV(a, m, s, o);
    const E = a.elleboog[R(s)], n = p.as.length - 1, end = p.as[n], wW = Math.hypot(p.L[n][0] - end[0], p.L[n][1] - end[1]);
    const { lijnPad, vlak, glad, zachtLijn, zachtVlak, ellips } = k();
    const geknipt = false;
    vlakMet(ctx, p, S, Object.assign(o.bedekt ? { rand: 0 } : {}, { kern: s > 0 ? 0.58 : 0.8, as: -0.05 * s, lijn: geknipt ? 0 : 1 }), { binnen: (g, t) => {
      // B4 (tekentijd): een mouw onder de mouw van een jas of overjas zie je niet; alleen het eind (manchet) kan er nog onder
      // uitkomen. Plooien, glans en patroon (de duurste, zachte lijnen) laten we dan weg.
      if (o.bedekt) { eindDetail(g, t); if (o.na) o.na(g, t, p); return; }
      if (m.kant !== 'zij') patroon(g, S, [Math.min(p.as[0][0], p.as[p.as.length - 1][0]) - 40, p.as[0][1] - 30, Math.max(p.as[0][0], p.as[p.as.length - 1][0]) + 40, p.as[p.as.length - 1][1] + 10], m);
      if (o.voor) o.voor(g, t, p);
      if (!o.kort) {
        // elleboog: plooien aan de binnenkant, waaierend naar buiten
        const x = E[0], y = E[1], wb = a.b.onderarm + (o.e || 0);
        for (const [dy, l, st] of [[-14, 0.55, 0.8], [-4, 0.8, 1], [7, 0.6, 0.85], [16, 0.4, 0.6]]) {
          plooi(g, [[x - wb * s, y + dy], [x - wb * (1 - l * 0.8) * s, y + dy + 4], [x - wb * (1 - l * 1.4) * s, y + dy + 11]], S, 0.4 * st * (o.plooi || 1), 1.5);
        }
        // de lange val van de mouw: een lichte baan aan de lichte kant
        zachtVlak(g, ellips(p.as[2][0] - 6, p.as[2][1] + 10, 5, 32), t.l, 0.18 + S.M.glans * 0.25, 6);
        zachtVlak(g, ellips(p.as[4][0] - 5, p.as[4][1], 4, 22), t.l, 0.12 + S.M.glans * 0.2, 5);
        // ophoping boven het eind (rib of elastiek trekt de stof samen)
        if (o.eind === 'rib' || o.eind === 'elastiek') for (const dy of [-26, -16]) plooi(g, [[end[0] - wW * s, end[1] + dy], [end[0], end[1] + dy + 3], [end[0] + wW * s, end[1] + dy - 2]], S, 0.45, 1.4);
      }
      eindDetail(g, t);
      if (o.na) o.na(g, t, p);
    } });
    function eindDetail(g, t) {
      if (o.eind === 'rib' || o.eind === 'elastiek') {
        const h = o.eind === 'rib' ? 11 : 6;
        const band = glad([[end[0] - wW * s, end[1] - h], [end[0] + wW * s, end[1] - h], [end[0] + wW * s, end[1] + 2], [end[0] - wW * s, end[1] + 2]], false, 1);
        ribBand(g, band, S, end[0] - wW, end[0] + wW, end[1] - h, end[1] + 2, o.eind === 'rib' ? 2.2 : 3);
        zachtLijn(g, lijnPad([[end[0] - wW * s, end[1] - h], [end[0] + wW * s, end[1] - h - 1]]), t.l, 0.3, 1, 0.6);
      } else if (o.eind === 'manchet' || o.eind === 'knopen') {
        naad(g, [[end[0] - wW * s, end[1] - 12], [end[0] + wW * s, end[1] - 13]], S, 0.5);
        if (o.eind === 'knopen') for (let i = 0; i < 4; i++) knoop(g, end[0] + (wW - 3) * s, end[1] - 6 - i * 4, 1.1, t.d);
      } else if (o.eind === 'zoom' && o.kort) {
        naad(g, [[p.L[n][0], p.L[n][1] - 5], [p.R[n][0], p.R[n][1] - 5]], S, 0.45);
      }
    }
    if (geknipt) {
      // omtrek zonder de binnenlijn boven de oksel: daar loopt de mouw over in de romp; wel een fijne armsgatnaad
      const S0 = a.schouder[R(s)], ok = (a.oksel && a.oksel[R(s)] ? a.oksel[R(s)][1] : S0[1] + 64) + 6;
      const z = new Path2D(); z.rect(-1000, -1000, 2000, 3000);
      const binnenkant = new Path2D(); binnenkant.rect(s > 0 ? S0[0] - 400 : S0[0], -200, 400, ok + 200); z.addPath(binnenkant);
      ctx.save(); ctx.clip(z, 'evenodd'); k().omtrek(ctx, p, S.t.k, 1, 0.85); ctx.restore();
      const top = p.as[0];
      if (!p.vast) naad(ctx, [[top[0] - 8 * s, top[1] - 6], [top[0] + 2 * s, top[1] + 30], [top[0] - 6 * s, ok - 4]], S, 0.3);
      ctx.restore();
    }
    // binnenkant van een korte mouw: donkere opening
    if (o.kort) zachtLijn(ctx, lijnPad([p.L[n], p.R[n]]), '#000000', 0.3, 1.6, 1);
    // manchet van het overhemd dat onder een jas uitsteekt
    if (o.hemdManchet) {
      const W = a.pols[R(s)];
      const mc = glad([[W[0] - (a.b.pols + 2) * s, end[1] - 1], [W[0] + (a.b.pols + 2) * s, end[1] - 1], [W[0] + (a.b.pols + 1.6) * s, end[1] + 4, 1], [W[0] - (a.b.pols + 1.6) * s, end[1] + 4, 1]], false, 1);
      vlak(ctx, mc, o.hemdManchet);
      vlak(ctx, mc, '#000000', 0.12);
    }
    return p;
  }

  /* ================================================================ bovenlijf ==== */
  // gedeelde opbouw van een shirt of trui van voren
  function shirtVoor(ctx, m, stuk, def) {
    const a = ankersVoor(m), b = a.b, B = buik(m), nk = nekB(m) + (def.halsPlus || 3);
    const S = stof(stuk, def.kleur, def.mat);
    const e = (def.e || 1) + B * 1.5;
    const zoom0 = def.zoom || 392;
    if (m.kant === 'achter') { rugTeken(ctx, m, a, S, rompV(a, { e, hals: nk, halsY: def.halsY || 112, halsMidden: (def.halsY || 112) + 4, zoom: zoom0, taille: def.taille || 0, blouse: def.blouse, zoomB: def.zoomB != null ? b.heup + e + def.zoomB : undefined }), def, { nk, e, zoom: zoom0, B }); return S; }
    if (def.mouw === 'geen') {
      // hemd: huid van de schouders en borst rond de armsgaten
      const T = Man.huidTonen ? Man.huidTonen(m) : m.huid;
      const romp = rompV(a, { e: 0, hals: nk, halsY: 110, halsMidden: 130, zoom: 260 });
      k().vorm(ctx, romp, T, { kern: 0.72, rand: 1.4, binnen: (g, t) => {
        for (const s of [-1, 1]) k().zachtLijn(g, k().lijnPad([[s * 10, 196], [s * 40, 214], [s * 70, 204]]), t.d, 0.3, 3, 3);
      } });
    }
    const zoom = def.zoom || 392;
    const pad = rompV(a, { e, hals: def.mouw === 'geen' ? nk - 2 : nk, halsY: def.halsY || 112, halsMidden: def.halsMidden, zoom, taille: def.taille || 0, blouse: def.blouse, zoomB: def.zoomB != null ? b.heup + e + def.zoomB : undefined });
    let romp = pad;
    if (def.mouw === 'geen') {
      // diepe armsgaten: knip ze uit
      const gat = new Path2D();
      for (const s of [-1, 1]) gat.addPath(k().glad([[s * (nk + 8), 116], [s * (b.schouder + 10), 120], [s * (b.schouder + 10), 240], [s * (b.borst - 8), 236], [s * (b.borst - 16), 200], [s * (nk + 14), 150]], false, 1));
      romp = new Path2D(); romp.addPath(pad); romp.addPath(gat);
      ctx.save(); ctx.clip(romp, 'evenodd');
      vlakMet(ctx, pad, S, { lijn: 0, binnen: (g, t) => def.romp && def.romp(g, t, S, a, m, { nk, e, zoom }) });
      ctx.restore();
      const r = new Path2D(); r.rect(-500, -200, 1000, 1200); r.addPath(gat);
      ctx.save(); ctx.clip(r, 'evenodd'); k().omtrek(ctx, pad, S.t.k, 1, 0.85); ctx.restore();
      ctx.save(); ctx.clip(pad); for (const s of [-1, 1]) k().zachtLijn(ctx, k().lijnPad([[s * (b.borst - 16), 200], [s * (b.borst - 8), 236]]), S.t.d, 0.5, 2.4, 1.2); ctx.restore();
    } else {
      vlakMet(ctx, pad, S, { binnen: (g, t) => {
        patroon(g, S, [-b.schouder - 10, 96, b.schouder + 10, zoom + 10], m);
        // de borst vangt licht, onder de borst een zachte schaduw, plooien van taille naar oksel
        k().zachtVlak(g, k().ellips(-34, 196, 24, 40), t.l, 0.14 + S.M.glans * 0.08, 18);
        for (const s of [-1, 1]) {
          plooi(g, [[s * 26, zoom - 34], [s * 44, zoom - 52], [s * (b.taille + e - 2), 318]], S, 0.28 * (def.kreuk || 1), 2.6);
          if (S.M.plooi >= 0.8) plooi(g, [[s * 46, 232], [s * 60, 222], [s * (b.borst + e - 2), 214]], S, 0.2 * (def.kreuk || 1), 2);
        }
        if (B > 0.2) k().zachtLijn(g, k().lijnPad([[-b.taille, 300], [0, 312 + B * 6], [b.taille, 300]]), t.l, 0.12 + B * 0.1, 3, 4);
        if (def.romp) def.romp(g, t, S, a, m, { nk, e, zoom });
      } });
    }
    // hals
    if (def.hals) def.hals(ctx, S, a, m, { nk, e, zoom });
    if (def.na) def.na(ctx, S, a, m, { nk, e, zoom });
    return S;
  }
  // ronde hals met een geribde band
  function rondeHals(ctx, S, a, m, o, breed) {
    const nk = o.nk, w = breed || 4.5;
    const { glad, lijn, lijnPad, zachtVlak, ellips } = k();
    const band = glad([[-nk, 110], [-nk * 0.6, 124], [0, 128], [nk * 0.6, 124], [nk, 110], [nk + w, 111], [nk * 0.65 + w * 0.6, 127 + w * 0.6], [0, 131 + w], [-nk * 0.65 - w * 0.6, 127 + w * 0.6], [-nk - w, 111]], false, 1);
    vlakMet(ctx, band, { t: toon(S, -0.08), M: S.M }, { kern: 0.7, rand: 0, boven: 0.2, lijn: 0.8, binnen: (g, t) => {
      if (fijn(m) > 1.4) for (let i = -10; i <= 10; i++) { const u = i / 10, x = u * (nk + w * 0.5), y = 112 + (1 - u * u) * 17; lijn(g, lijnPad([[x * 0.98, y - w * 0.4], [x * 1.02, y + w * 0.7]]), t.d, 0.4, 0.3); }
    } });
    zachtVlak(ctx, ellips(0, 134 + w, nk * 0.7, 3), '#000000', 0.18, 3);
  }
  function boord(g, S, a, e, zoom, h, zb) {
    const x = zb != null ? zb : a.b.heup + e + 1;
    const p = k().glad([[-x - 1, zoom - h], [x + 1, zoom - h], [x, zoom], [-x, zoom]], false, 1);
    ribBand(g, p, S, -x - 1, x + 1, zoom - h, zoom + 1, 2.2);
    k().zachtLijn(g, k().lijnPad([[-x, zoom - h], [x, zoom - h]]), S.t.l, 0.3, 1, 0.6);
    k().zachtLijn(g, k().lijnPad([[-x, zoom - h + 2], [x, zoom - h + 2]]), S.t.d, 0.35, 1.6, 1);
  }

  const BOVEN = {
    tee: { def: (st, m) => ({ kleur: '#1c1c1f', mat: 'katoen', e: 1.2, zoom: 394, mouw: 'kort', kortL: 0.42, kreuk: 1,
      hals: (c, S, a, m2, o) => rondeHals(c, S, a, m2, o, 3.6) }) },
    hemd: { def: (st, m) => ({ kleur: '#ecebe6', mat: 'jersey', e: 0, zoom: 392, mouw: 'geen', halsMidden: 150, halsPlus: 6, kreuk: 0.8,
      romp: (g, t, S, a) => { for (let x = -a.b.borst; x < a.b.borst; x += 2.2) k().lijn(g, k().lijnPad([[x, 140], [x * 0.92, 392]]), t.d, 0.35, 0.1); } }) },
    longsleeve: { def: (st, m) => ({ kleur: '#1c1c1f', mat: 'jersey', e: 0.4, zoom: 392, kreuk: 0.8, mouwO: { eind: 'zoom', lang: 2, plooi: 0.8 },
      hals: (c, S, a, m2, o) => rondeHals(c, S, a, m2, o, 2.6) }) },
    sweater: { def: (st, m) => ({ kleur: '#3a3d42', mat: 'brei', e: 2.6, zoom: 386, zoomB: -3, blouse: 4, kreuk: 0.7, mouwO: { eind: 'rib', lang: 1, bol: 1.5 },
      romp: (g, t, S, a, m2, o) => boord(g, S, a, o.e, o.zoom, 12),
      hals: (c, S, a, m2, o) => rondeHals(c, S, a, m2, o, 5) }) },
    hoodie: {
      eerst: (ctx, m, st) => kapAchter(ctx, m, stof(st, '#1c1c1f', 'katoen')),
      def: (st, m) => ({ kleur: '#1c1c1f', mat: 'katoen', e: 3, zoom: 386, zoomB: -3, blouse: 5, kreuk: 1.1, kapRug: true, mouwO: { eind: 'rib', lang: 2, bol: 2 },
        romp: (g, t, S, a, m2, o) => {
          boord(g, S, a, o.e, o.zoom, 12);
          // buidelzak: trapezium op de buik met schuine openingen aan de zijkant
          const y0 = 300, y1 = o.zoom - 13, bw = a.b.taille - 8;
          const zak = k().glad([[-bw + 12, y0, 1], [bw - 12, y0, 1], [bw + 2, y1 - 30], [bw + 3, y1, 1], [-bw - 3, y1, 1], [-bw - 2, y1 - 30]], false, 1);
          k().zachtVlak(g, k().verschoven(zak, 1.5, 2), '#000000', 0.3, 2.4);
          k().vorm(g, zak, t, { kern: 0.74, rand: 0, boven: 0.15, lijn: 0.8, binnen: (h) => {
            plooi(h, [[-bw + 20, y1 - 8], [0, y1 - 14], [bw - 20, y1 - 8]], S, 0.3, 2);
          } });
          for (const s of [-1, 1]) zakSpleet(g, [[s * (bw - 12), y0 + 1], [s * (bw + 1), y1 - 30]], S, 0.8);
          naad(g, [[-bw + 12, y0 + 2.4], [bw - 12, y0 + 2.4]], S, 0.3);
        },
        hals: (c, S, a, m2, o) => kapVoor(c, S, a, m2, o, st && st.id === 'zhoodie') }),
      zij: null,
    },
    polo: { def: (st, m) => {
      const brei = st && st.id === 'breipolo';
      return ({ kleur: '#1c1c1f', mat: brei ? 'brei' : 'katoen', e: 1.4, zoom: brei ? 388 : 394, mouw: 'kort', kortL: 0.4, kortEind: 'zoom', halsMidden: 132, halsPlus: 3,
        romp: (g, t, S, a, m2, o) => {
          if (brei) { boord(g, S, a, o.e, o.zoom, 10); if (fijn(m2) > 1.3) for (let y = 140; y < o.zoom - 10; y += 3.2) k().lijn(g, k().lijnPad([[-a.b.borst - 6, y], [a.b.borst + 6, y]]), t.d, 0.35, 0.12); }
          // knoopsluiting
          const pl = k().glad([[-5, 118], [5, 118], [5, 176, 1], [-5, 176, 1]], false, 1);
          if (!brei) { k().vlak(g, pl, t.d, 0.25); naad(g, [[-5, 120], [-5, 176], [5, 176], [5, 120]], S, 0.4); for (const y of [142, 162]) knoop(g, 0, y, 1.6, k().mix(S.b, '#ffffff', 0.3)); }
        },
        hals: (c, S, a, m2, o) => { halsV(c, m2, a, o.nk, 108, brei ? 150 : 136); hemdKraag(c, m2, a, S, { nk: o.nk, hy: 116, punt: 24, open: brei, wijd: brei ? 4 : 0 }); } });
    } },
    tracktop: { def: (st, m) => {
      const vel = st && st.id === 'velours';
      const S0 = stof(st, '#1c1c1f', vel ? 'velours' : 'nylon');
      const streep = vel ? null : (S0.ruw === '#ecebe6' ? '#1c1c1f' : '#d8d6d0');
      return ({ kleur: '#1c1c1f', mat: vel ? 'velours' : 'nylon', e: 2, zoom: 388, zoomB: -3, blouse: 3, halsY: 100, halsMidden: 102, halsPlus: 2, kreuk: vel ? 0.6 : 1,
        mouwO: { eind: 'rib', lang: 2, voor: (g, t, p) => { if (streep) { const q = p.L.map((v, i) => [v[0] * 0.5 + p.as[i][0] * 0.5, v[1]]); k().lijn(g, k().lijnPad(q.slice(1)), streep, 3.2, 0.85); k().lijn(g, k().lijnPad(q.slice(1).map((v) => [v[0] + (v[0] > 0 ? 4.6 : -4.6), v[1]])), streep, 1.6, 0.7); } } },
        romp: (g, t, S, a, m2, o) => {
          boord(g, S, a, o.e, o.zoom, 11);
          rits(g, [[0, 100], [0, o.zoom]], S, 0.9);
          trekker(g, 0, 104, 1);
          for (const s of [-1, 1]) { zakSpleet(g, [[s * 30, 318], [s * 42, 352]], S, 0.7); if (streep) k().lijn(g, k().lijnPad([[s * (o.nk + 4), 112], [s * (a.b.schouder - 8), 138]]), streep, 1.4, 0.4); }
          if (vel) k().zachtVlak(g, k().ellips(-40, 260, 14, 70), k().mix(t.l, '#ffffff', 0.1), 0.22, 18);
        },
        hals: (c, S, a, m2, o) => {
          // opstaande kraag, rits tot boven
          const kr = k().glad([[-o.nk - 1, 90], [o.nk + 1, 90], [o.nk + 4, 112], [0, 114], [-o.nk - 4, 112]], false, 1);
          vlakMet(c, kr, S, { kern: 0.7, rand: 1, boven: 0.25, lijn: 0.9 });
          rits(c, [[0, 92], [0, 113]], S, 0.9);
          trekker(c, 1.2, 98, 1);
        } });
    } },
    overhemd: { def: (st, m) => overhemdDef(st, m) },
    col: { def: (st, m) => {
      const rond = st && st.id === 'kasjmiertrui';
      return ({ kleur: '#1c1c1f', mat: 'brei', e: 1, zoom: 380, kreuk: 0.55, halsY: rond ? 112 : 104, halsMidden: rond ? 130 : 112, halsPlus: rond ? 3 : 1, zoomB: -1, mouwO: { eind: 'rib', lang: 2, plooi: 0.6 },
        romp: (g, t, S, a, m2, o) => {
          boord(g, S, a, o.e, o.zoom, 8, a.b.heup + o.e - 2);
          if (fijn(m2) > 1.5 && !rond) for (let x = -a.b.borst - 6; x < a.b.borst + 6; x += 3) k().lijn(g, k().lijnPad([[x, 130], [x * 0.95, o.zoom - 8]]), t.d, 0.4, 0.1);
        },
        hals: (c, S, a, m2, o) => rond ? rondeHals(c, S, a, m2, o, 3.4) : colKraag(c, S, a, m2, o) });
    } },
  };

  // de capuchon in de nek (achter): een dikke rol stof achter de nek, die over de schouders steekt
  function kapAchter(ctx, m, S) {
    const nk = nekB(m) + 3;
    const p = k().glad([[-nk - 22, 134], [-nk - 16, 104], [-nk + 2, 92], [0, 90], [nk - 2, 92], [nk + 16, 104], [nk + 22, 134], [0, 140]], false, 1);
    vlakMet(ctx, p, S, { kern: 0.7, rand: 1.2, boven: 0.25, onder: 0.5, binnen: (g, t) => {
      k().zachtVlak(g, k().ellips(0, 112, nk + 2, 12), '#000000', 0.45, 6);     // binnenkant van de kap
      plooi(g, [[-nk - 14, 108], [-nk - 4, 96]], S, 0.4, 2);
    } });
  }
  // een hoodie onder een jas: de kap ligt buiten op de kraag in de nek en steekt aan weerszijden van de hals uit
  function kapOpJas(ctx, m, S, o) {
    const nk = o.nk;
    const p = k().glad([[-nk - 24, 132], [-nk - 18, 104], [-nk + 2, 90], [0, 88], [nk - 2, 90], [nk + 18, 104], [nk + 24, 132], [nk + 4, 122], [0, 104], [-nk - 4, 122]], false, 1);
    vlakMet(ctx, p, S, { kern: 0.7, rand: 1, boven: 0.25, onder: 0.4, binnen: (g) => { k().zachtVlak(g, k().ellips(0, 104, nk, 8), '#000000', 0.4, 5); } });
    slag(ctx, [[-nk - 14, 128], [0, 124], [nk + 14, 128]], 0.35, 3);
  }
  // de rand van de capuchon die vóór om de hals ligt, plus de koordjes
  function kapVoor(ctx, S, a, m, o, kaal) {
    const nk = o.nk;
    const { glad, lijn, lijnPad, vlak, ellips, zachtVlak } = k();
    for (const s of [-1, 1]) {
      const rol = glad([[s * (nk - 2), 106], [s * (nk + 10), 108], [s * (nk + 14), 124], [s * 8, 140], [s * 1, 142], [s * 4, 134], [s * (nk + 2), 122]], false, 1);
      vlakMet(ctx, rol, S, { kern: s > 0 ? 0.4 : 0.85, rand: 0.8, boven: 0.3, lijn: 0.9, as: 0.6 * s });
    }
    zachtVlak(ctx, ellips(0, 146, 12, 4), '#000000', 0.3, 3);
    const kl = kaal ? k().mix(S.b, '#000000', 0.2) : '#bdb9b1';
    for (const s of [-1, 1]) {
      vlak(ctx, ellips(s * 7, 140, 1.4, 1.4), '#000000', 0.6);
      lijn(ctx, lijnPad([[s * 7, 140], [s * 8.5, 164], [s * 7.5, 186]]), kl, 1.6, 0.9);
      if (!kaal) vlak(ctx, ellips(s * 7.5, 189, 1.3, 3), '#8e8a82');
    }
  }
  function colKraag(ctx, S, a, m, o) {
    const nk = o.nk, top = 90;
    const { glad, lijn, lijnPad, zachtLijn } = k();
    const kol = glad([[-nk - 1, top], [nk + 1, top], [nk + 4, top + 16], [nk + 3, 124], [0, 128], [-nk - 3, 124], [-nk - 4, top + 16]], false, 1);
    vlakMet(ctx, kol, S, { kern: 0.72, rand: 1.2, boven: 0.15, binnen: (g, t) => {
      for (let x = -nk - 3; x < nk + 4; x += 2.4) lijn(g, lijnPad([[x, top + 3], [x * 1.06, 126]]), t.d, 0.45, 0.35);
      // de omslag: een rand halverwege met licht erboven
      zachtLijn(g, lijnPad([[-nk - 4, top + 17], [0, top + 20], [nk + 4, top + 17]]), t.d, 0.55, 1.8, 1.2);
      zachtLijn(g, lijnPad([[-nk - 3, top + 14], [-4, top + 17]]), t.l, 0.35, 1.4, 1);
      plooi(g, [[-nk + 2, top + 24], [-4, top + 30], [6, top + 28]], S, 0.3, 1.6);
    } });
    slag(ctx, [[-nk - 4, 128], [0, 132], [nk + 4, 128]], 0.3, 3);
  }
  // overhemd: kraag, knoopsluiting, pas over de schouders, manchet; ingestopt (top) of los (katoen)
  function overhemdDef(st, m) {
    const id = (st && st.id) || 'overhemd';
    const los = id === 'katoenhemd' || id === 'zijde' || id === 'designer';
    const mat = id === 'zijde' ? 'zijde' : 'katoen';
    const verborgen = id === 'zwarthemd';
    const open = id !== 'zwarthemd';
    return ({ kleur: '#ecebe6', mat, e: id === 'zijde' ? 2 : 0.6, zoom: los ? 400 : ingestopt(m), zoomB: los ? undefined : -4, taille: los ? 1 : -1, halsMidden: open ? 150 : 128, halsY: 106, halsPlus: 2, kreuk: id === 'overhemd' ? 0.7 : 1,
      mouwO: { eind: 'manchet', lang: 4, plooi: 0.9, na: (g, t, p) => { if (id === 'overhemd') { const n = p.as.length - 1; k().vlak(g, k().ellips(p.as[n][0], p.as[n][1] - 5, 2, 2), '#c9c6bd'); k().vlak(g, k().ellips(p.as[n][0] - 0.6, p.as[n][1] - 5.6, 0.7, 0.6), '#ffffff', 0.8); } } },
      romp: (g, t, S, a, m2, o) => {
        // pas over de schouders
        naad(g, [[-a.b.schouder + 8, 150], [-o.nk - 6, 140], [o.nk + 6, 140], [a.b.schouder - 8, 150]], S, 0.3);
        // knoopsluiting
        if (!verborgen) {
          naad(g, [[-4, open ? 150 : 128], [-4, o.zoom]], S, 0.45);
          naad(g, [[4, open ? 150 : 128], [4, o.zoom]], S, 0.25);
          const kl = k().mix(S.b, S.M.glans > 0.5 ? '#ffffff' : '#c8c4ba', 0.35);
          for (let y = open ? 176 : 140; y < o.zoom - 6; y += 38) knoop(g, 0, y, 1.6, kl);
        } else naad(g, [[5, 128], [5, o.zoom]], S, 0.35);
        if (!los) {
          // ingestopt: de stof bloest over de broeksband
          for (const s of [-1, 1]) for (const dx of [10, 26, 44]) plooi(g, [[s * dx, o.zoom - 4], [s * (dx + 2), o.zoom - 26]], S, 0.35, 1.6);
          k().zachtLijn(g, k().lijnPad([[-a.b.taille, o.zoom - 10], [a.b.taille, o.zoom - 10]]), t.l, 0.18, 4, 4);
        } else {
          // hemdslip: de zoom loopt aan de zijkant omhoog
          naad(g, [[-a.b.heup - o.e, o.zoom - 18], [-a.b.heup + 14, o.zoom - 2], [0, o.zoom], [a.b.heup - 14, o.zoom - 2], [a.b.heup + o.e, o.zoom - 18]], S, 0.3);
          if (S.M.glans > 0.5) for (const s of [-1, 1]) { k().zachtLijn(g, k().lijnPad([[s * 50, 200], [s * 42, 280], [s * 30, 380]]), k().mix(t.l, '#ffffff', 0.2), s < 0 ? 0.3 : 0.12, 5, 6); plooi(g, [[s * 56, 240], [s * 48, 300], [s * 36, 380]], S, 0.3, 2.4); }
        }
        if (id === 'overhemd' || id === 'katoenhemd') zachtBorstzak(g, S, -42, 170);
      },
      hals: (c, S, a, m2, o) => {
        if (open) halsV(c, m2, a, o.nk, 104, id === 'zijde' || id === 'designer' ? 158 : 146);
        hemdKraag(c, m2, a, S, { nk: o.nk, hy: 112, punt: id === 'zijde' ? 36 : 30, open, wijd: id === 'zijde' ? 6 : 0 });
      } });
  }
  function zachtBorstzak(g, S, x, y) {
    const p = k().glad([[x - 11, y, 1], [x + 11, y, 1], [x + 11, y + 22], [x, y + 26], [x - 11, y + 22]], false, 1);
    k().zachtVlak(g, k().verschoven(p, 1, 1.4), '#000000', 0.18, 1.6);
    naad(g, [[x - 11, y], [x - 11, y + 22], [x, y + 26], [x + 11, y + 22], [x + 11, y]], S, 0.35);
    naad(g, [[x - 11, y + 3], [x + 11, y + 3]], S, 0.25);
  }

  /* ================================================================ jas ==== */
  // Een jas van voren. def: kleur, mat, e, zoom, zoomB, taille, uitloop, pad, open ('dicht' | 'half' | 'open'), opening (pad of fn), kraag(fn),
  // romp(fn binnen), mouwO, mouwloos, na(fn)
  function jasVoor(ctx, m, stuk, def) {
    const a = ankersVoor(m), b = a.b, B = buik(m), nk = nekB(m) + (def.halsPlus || 7);
    const S = stof(stuk, def.kleur, def.mat);
    const e = (def.e || 4) + B * (def.buikRuim || 2.5);
    const zoom = def.zoom;
    const pad = rompV(a, { e, hals: nk, halsY: def.halsY || 116, halsMidden: def.halsMidden, zoom, zoomB: def.zoomB != null ? b.heup + e + def.zoomB : undefined, zoomMidden: def.zoomMidden, taille: def.taille || 0, pad: def.pad, uitloop: def.uitloop, blouse: def.blouse });
    const o = { a, b, nk, e, zoom, S, B };
    if (m.kant === 'achter') { rugTeken(ctx, m, a, S, rompV(a, { e, hals: nk, halsY: def.halsY || 116, halsMidden: (def.halsY || 116) + 2, zoom, zoomB: def.zoomB != null ? b.heup + e + def.zoomB : undefined, taille: def.taille || 0, pad: def.pad, uitloop: def.uitloop, blouse: def.blouse }), def, o); return o; }
    // een open jas zonder iets eronder valt dicht (anders zie je door hem heen)
    const gat = def.opening && heeftOnder(m, 'bovenlijf', def.onderOok || []) ? def.opening(o) : null;
    const binnen = (g, t) => {
      patroon(g, S, [-b.schouder - 20, 96, b.schouder + 20, zoom + 10], m);
      k().zachtVlak(g, k().ellips(-36, 192, 22, 34), t.l, 0.16 + S.M.glans * 0.35, 12);
      if (S.M.glans > 0.6) {
        // leer: brede glans op de bollingen van borst en schouder
        k().zachtVlak(g, k().ellips(-50, 172, 10, 30, 0.25), k().mix(t.l, '#ffffff', 0.25), 0.4, 8);
        k().zachtVlak(g, k().ellips(-34, zoom - 60, 8, 30), t.l, 0.25, 8);
        k().zachtVlak(g, k().ellips(44, 190, 8, 24, -0.2), t.l, 0.12, 8);
      }
      for (const s of [-1, 1]) plooi(g, [[s * 22, Math.min(zoom, 400) - 50], [s * 42, Math.min(zoom, 400) - 66], [s * (b.taille + e), 316]], S, 0.4, 2.6);
      if (def.romp) def.romp(g, t, o);
    };
    if (gat) {
      // binnenkant (voering) aan de rand van de opening, dan de jas met het gat
      vlakMetGat(ctx, pad, gat, S, { binnen });
      if (def.randOpening) def.randOpening(ctx, o);
      else for (const s of [-1, 1]) if (def.openRand) slag(ctx, def.openRand(o, s), 0.4, 2.6);
    } else vlakMet(ctx, pad, S, { binnen });
    DICHT = !gat && !!def.opening;
    if (DICHT && def.dicht !== false) dichtNaad(ctx, o, def);
    const hood = typeof m.heeft === 'function' && m.heeft('bovenlijf');
    if (hood && hood.snit === 'hoodie' && !def.geenKap) kapOpJas(ctx, m, stof(hood, '#1c1c1f', 'katoen'), o);
    if (def.kraag) def.kraag(ctx, o);
    DICHT = false;
    if (def.mouwloos) for (const s of [-1, 1]) {
      // armsgat van een bodywarmer of gilet: een omboorde rand
      const p = k().glad([[s * (b.schouder - 14), 140], [s * (b.schouder - 4 + e * 0.6), 146], [s * (b.borst + e), 204], [s * (b.borst + e - 2), 230]], true, 1);
      k().lijn(ctx, p, S.t.d, 1.6, 0.6);
    }
    if (def.na) def.na(ctx, o);
    return o;
  }
  // Opening van een open jas: van de hals naar de zoom, wijd = halve breedte onderaan.
  function openV(nk, top, borstX, borstY, wijd, zoom) {
    return k().glad([[-nk + 1, top], [nk - 1, top], [nk - 2, top + 30], [borstX, borstY], [wijd, zoom + 4], [-wijd, zoom + 4], [-borstX, borstY], [-nk + 2, top + 30]], false, 1);
  }
  // Ziet hij er onder de jas iets? (m.onder van PC5). Zonder lijst nemen we aan van wel.
  // Ligt er iets onder? (m.heeft van PC5; zonder register nemen we aan van wel)
  function heeftOnder(m, plek, ook) {
    if (typeof m.heeft !== 'function') return !m.onder || m.onder.some((x) => (x.plek || x) === plek);
    if (m.heeft(plek)) return true;
    return (ook || []).some((p) => m.heeft(p));
  }
  // een jas die dicht moet omdat er niets onder zit: een sluiting in het midden
  function dichtNaad(ctx, o, def) {
    ctx.save();
    if (def.mat === 'leer' || def.mat === 'nylon' || def.mat === 'katoen') rits(ctx, [[0, 118], [0, o.zoom]], o.S, 0.8);
    else { naad(ctx, [[0, 130], [0, o.zoom]], o.S, 0.5); for (let y = 170; y < Math.min(o.zoom, 470); y += 50) knoop(ctx, 3, y, 2.4, k().mix(o.S.b, '#000000', 0.45)); }
    ctx.restore();
  }

  const JAS = {
    bomber: { def: (st, m) => ({
      kleur: '#1c1c1f', mat: 'nylon', e: 7, zoom: 384, zoomB: -5, blouse: 5, halsPlus: 8,
      // rits half open: de opening is een smalle V tot op de borst
      opening: (o) => k().glad([[-o.nk + 2, 112], [o.nk - 2, 112], [10, 170], [1.6, 236, 1], [-1.6, 236, 1], [-10, 170]], false, 1),
      randOpening: (ctx2, o) => { for (const s of [-1, 1]) { slag(ctx2, [[s * (o.nk - 1), 116], [s * 10, 170], [s * 2, 232]], 0.45, 2.4); } },
      romp: (g, t, o) => {
        const { b, zoom, S } = o;
        rits(g, [[0, 236], [0, zoom - 2]], S, 0.85);
        for (const s of [-1, 1]) rits(g, [[s * 9.5, 172], [s * 1.8, 234]], S, 0.7);
        trekker(g, 1.5, 230, 1);
        // de stof bolt boven de boord: ronde plooien die naar de boord trekken
        for (const s of [-1, 1]) for (const [dx, h] of [[14, 1], [32, 0.7], [50, 1], [66, 0.6]]) plooi(g, [[s * dx, zoom - 15], [s * (dx + 1.5), zoom - 15 - 22 * h]], S, 0.5, 2.2);
        k().zachtLijn(g, k().lijnPad([[-b.heup - o.e, zoom - 20], [b.heup + o.e, zoom - 20]]), '#000000', 0.25, 4, 3);
        // steekzakken: schuin, met een paspel
        for (const s of [-1, 1]) {
          // paspelzak: een lip van stof boven een donkere spleet, schuin naar de zij
          const lip = k().glad([[s * 26, 292], [s * 31, 290], [s * 50, 336], [s * 45, 338]], false, 1);
          zakSpleet(g, [[s * 25, 295], [s * 44, 340]], S, 1.2);
          k().vorm(g, lip, t, { kern: 0.6, rand: 0, lijn: 0.7, boven: 0.3 });
        }
        // zijnaad en schoudernaad (raglan van de kraag naar de oksel)
        for (const s of [-1, 1]) naad(g, [[s * (o.nk + 8), 118], [s * (b.borst - 6), 196]], S, 0.3);
        boord(g, S, o.a, o.e, zoom, 15, b.heup + o.e - 5);
      },
      kraag: (ctx2, o) => {
        // geribde kraag die rond de hals staat, aan de voorkant open bij de rits
        const { nk, S } = o;
        for (const s of [-1, 1]) {
          const kr = k().glad([[s * 2, 113], [s * (nk - 2), 100], [s * (nk + 6), 101], [s * (nk + 14), 114], [s * (nk + 8), 122], [s * 9, 128]], false, 1);
          vlakMet(ctx2, kr, { t: toon(S, -0.05), M: S.M }, { kern: s > 0 ? 0.4 : 0.85, rand: 0.8, boven: 0.2, lijn: 0.9, binnen: (g, t) => {
            for (let i = 0; i < 9; i++) { const u = i / 8; k().lijn(g, k().lijnPad([[s * (4 + u * (nk + 6)), 101 + (1 - u) * 10], [s * (8 + u * (nk + 4)), 126 - u * 6]]), t.d, 0.5, 0.4); }
          } });
        }
      },
      mouwO: { eind: 'rib', lang: 2, bol: 2, manchet: 12.5, plooi: 1.2, na: (g, t, p) => {
        // mouwzak met rits op de linkerbovenarm (rechts op het scherm)
        if (p.as[1][0] > 0) {
          const [x, y] = p.as[1];
          const z = k().glad([[x - 8, y + 6, 1], [x + 9, y + 6, 1], [x + 9, y + 30], [x + 0.5, y + 33], [x - 8, y + 30]], false, 1);
          k().zachtVlak(g, k().verschoven(z, 1, 1.6), '#000000', 0.3, 1.6);
          k().vlak(g, z, t.b, 0.9);
          naad(g, [[x - 8, y + 6], [x - 8, y + 30], [x + 0.5, y + 33], [x + 9, y + 30], [x + 9, y + 6]], { t, M: MAT.nylon }, 0.4);
          rits(g, [[x - 6, y + 10], [x + 7, y + 10]], { t, M: MAT.nylon }, 0.6);
        }
      } },
    }) },
    leer: { def: (st, m) => {
      const kroko = st && st.id === 'kroko';
      return ({
        kleur: '#1c1c1f', mat: 'leer', e: 4.5, zoom: 394, zoomB: 1, taille: -2, halsPlus: 8,
        opening: (o) => openV(o.nk, 110, 20, 250, 22, o.zoom),
        randOpening: (ctx2, o) => { for (const s of [-1, 1]) { slag(ctx2, [[s * 20, 250], [s * 22, o.zoom]], 0.5, 3); k().zachtLijn(ctx2, k().lijnPad([[s * 21, 252], [s * 23, o.zoom]]), o.S.t.l, 0.3, 1, 0.6); } },
        romp: (g, t, o) => {
          const { zoom, S } = o;
          for (const s of [-1, 1]) {
            // naad van het voorpand, de rits langs de rand, steekzak met rits
            naad(g, [[s * 46, 150], [s * 52, 240], [s * 50, zoom]], S, 0.45);
            if (!kroko) rits(g, [[s * 24, 252], [s * 25, zoom - 2]], S, 0.6, '#9d9a93');
            rits(g, [[s * 32, 330], [s * 48, 322]], S, 0.7, '#9d9a93');
            zakSpleet(g, [[s * 32, 333], [s * 48, 325]], S, 0.6);
          }
          naad(g, [[-o.b.heup - o.e, zoom - 10], [o.b.heup + o.e, zoom - 10]], S, 0.45);
        },
        kraag: (ctx2, o) => { for (const s of [-1, 1]) revers(ctx2, m, s, o.S, { nk: o.nk, hy: 112, breed: 24, gorge: 140, breuk: [20, 250] }); },
        mouwO: { eind: 'zoom', lang: 5, plooi: 1.3, na: (g, t, p) => { const n = p.as.length - 1; rits(g, [[p.R[n][0] * 0.3 + p.as[n][0] * 0.7, p.as[n][1] - 22], [p.R[n][0] * 0.3 + p.as[n][0] * 0.7, p.as[n][1]]], { t, M: MAT.leer }, 0.5, '#9d9a93'); } },
      });
    } },
    colbert: { def: (st, m) => colbertDef(st, m) },
    jack: { def: (st, m) => {
      const id = (st && st.id) || 'windjack';
      if (id === 'spijkerjack') return ({
        kleur: '#2f5596', mat: 'denim', e: 3.5, zoom: 380, zoomB: -2, halsPlus: 7,
        opening: (o) => k().glad([[-o.nk + 1, 112], [o.nk - 1, 112], [14, 200], [2, 236, 1], [-2, 236, 1], [-14, 200]], false, 1),
        randOpening: (ctx2, o) => { for (const s of [-1, 1]) slag(ctx2, [[s * (o.nk - 1), 116], [s * 14, 200], [s * 2, 234]], 0.4, 2.2); },
        romp: (g, t, o) => {
          const { b, zoom, S } = o;
          naad(g, [[-3, 236], [-3, zoom]], S, 0.5, true);
          for (const y of [250, 290, 330]) knoop(g, 0, y, 2.2, '#8a6a3a', '#d9b980');
          for (const s of [-1, 1]) {
            naad(g, [[s * (b.schouder - 10), 160], [s * 30, 168], [s * 8, 176]], S, 0.45, true);         // pas
            naad(g, [[s * 34, 178], [s * 36, 260], [s * 36, zoom - 14]], S, 0.4, true);                   // naad voorpand
            const x = s * 42, y = 186;
            const z = k().glad([[x - 15, y, 1], [x + 15, y, 1], [x + 15, y + 26], [x, y + 30], [x - 15, y + 26]], false, 1);
            naad(g, [[x - 15, y], [x - 15, y + 26], [x, y + 30], [x + 15, y + 26], [x + 15, y]], S, 0.5, true);
            const klep = k().glad([[x - 16, y - 2, 1], [x + 16, y - 2, 1], [x + 15, y + 10], [x, y + 14], [x - 15, y + 10]], false, 1);
            k().zachtVlak(g, k().verschoven(klep, 1, 2), '#000000', 0.3, 1.6);
            k().vlak(g, klep, t.b); naad(g, [[x - 15, y + 8], [x, y + 12], [x + 15, y + 8]], S, 0.4, true);
            knoop(g, x, y + 9, 1.6, '#8a6a3a', '#d9b980'); void z;
            zakSpleet(g, [[s * 46, 300], [s * 52, 340]], S, 0.6);
          }
          naad(g, [[-b.heup - o.e, zoom - 14], [b.heup + o.e, zoom - 14]], S, 0.5, true);
          for (const s of [-1, 1]) knoop(g, s * (b.heup - 4), zoom - 7, 1.8, '#8a6a3a', '#d9b980');
        },
        kraag: (ctx2, o) => { for (const s of [-1, 1]) { const kr = k().glad([[s * (o.nk - 3), 104], [s * (o.nk + 8), 106], [s * (o.nk + 16), 120], [s * (o.nk + 4), 150, 1], [s * 6, 132], [s * (o.nk - 4), 116]], false, 1); vlakMet(ctx2, kr, o.S, { kern: s > 0 ? 0.4 : 0.85, rand: 1, boven: 0.25, lijn: 0.9, binnen: (g) => naad(g, [[s * (o.nk + 12), 120], [s * (o.nk + 3), 146]], o.S, 0.4, true) }); slag(ctx2, [[s * (o.nk + 16), 122], [s * (o.nk + 4), 150]], 0.3, 2.2); } },
        mouwO: { eind: 'knopen', lang: 2, plooi: 1 },
      });
      if (id === 'suede') return ({
        kleur: '#94562b', mat: 'suede', e: 4, zoom: 386, zoomB: 0, halsPlus: 7,
        opening: (o) => openV(o.nk, 110, 16, 230, 16, o.zoom),
        openRand: (o, s) => [[s * 16, 232], [s * 16, o.zoom]],
        romp: (g, t, o) => {
          const { zoom, S } = o, r = k().rng(91);
          for (let i = 0; i < 260 * Math.min(1, fijn(m) / 2); i++) { const x = -90 + r() * 180, y = 130 + r() * (zoom - 130); g.fillStyle = k().rgba(r() < 0.5 ? t.l : t.d, 0.04 + r() * 0.05); g.fillRect(x, y, 3 + r() * 4, 2 + r() * 3); }
          for (const s of [-1, 1]) { zakSpleet(g, [[s * 30, 318], [s * 34, 352]], S, 0.6); naad(g, [[s * 22, zoom - 12], [s * (o.b.heup + o.e), zoom - 12]], S, 0.35); }
        },
        kraag: (ctx2, o) => { for (const s of [-1, 1]) { const kr = k().glad([[s * (o.nk - 3), 104], [s * (o.nk + 8), 106], [s * (o.nk + 18), 124], [s * (o.nk + 6), 158, 1], [s * 14, 228], [s * (o.nk - 2), 130]], false, 1); vlakMet(ctx2, kr, o.S, { kern: s > 0 ? 0.4 : 0.85, rand: 0.6, boven: 0.2, lijn: 0.9 }); slag(ctx2, [[s * (o.nk + 18), 126], [s * (o.nk + 6), 158], [s * 15, 226]], 0.35, 2.4); } },
        mouwO: { eind: 'zoom', lang: 3, plooi: 0.8 },
      });
      // windjack: nylon, dicht met rits, kraag met de capuchon erin opgerold, elastiek aan pols en zoom
      return ({
        kleur: '#1c1c1f', mat: 'nylon', e: 6, zoom: 384, zoomB: -3, blouse: 4, halsPlus: 6, halsY: 104, halsMidden: 106,
        romp: (g, t, o) => {
          const { zoom, S } = o;
          rits(g, [[0, 104], [0, zoom]], S, 0.9);
          trekker(g, 0, 112, 1);
          for (const s of [-1, 1]) {
            naad(g, [[s * 2.5, 104], [s * 2.5, zoom]], S, 0.3);
            zakSpleet(g, [[s * 30, 300], [s * 36, 344]], S, 0.8);
            for (const [dx, h] of [[18, 1], [44, 0.8]]) plooi(g, [[s * dx, zoom - 8], [s * (dx + 5), zoom - 34 * h]], S, 0.45, 2);
          }
          k().zachtVlak(g, k().ellips(-40, 260, 14, 80), k().mix(t.l, '#ffffff', 0.15), 0.3, 14);
          naad(g, [[-o.b.heup - o.e, zoom - 8], [o.b.heup + o.e, zoom - 8]], S, 0.4);
        },
        kraag: (ctx2, o) => {
          const kr = k().glad([[-o.nk - 3, 90], [o.nk + 3, 90], [o.nk + 7, 112], [0, 116], [-o.nk - 7, 112]], false, 1);
          vlakMet(ctx2, kr, o.S, { kern: 0.7, rand: 1.2, boven: 0.25, binnen: (g, t) => { naad(g, [[-o.nk - 2, 96], [o.nk + 2, 96]], o.S, 0.4); rits(g, [[0, 92], [0, 115]], o.S, 0.9); } });
        },
        mouwO: { eind: 'elastiek', lang: 3, bol: 2.5, manchet: 12, plooi: 1.2 },
      });
    } },
    donsjas: { def: (st, m) => {
      const glans = st && st.id === 'kadedons';
      return ({
        kleur: '#1c1c1f', mat: glans ? 'zijde' : 'nylon', e: 11, buikRuim: 3, zoom: glans ? 378 : 400, zoomB: -4, blouse: 3, halsPlus: 8, halsY: 96, halsMidden: 98, kraagRug: 22,
        rug: (g, t, o) => { for (let y = 132; y < o.zoom - 6; y += 24) { k().zachtLijn(g, k().lijnPad([[-o.b.schouder - 20, y], [0, y + 3], [o.b.schouder + 20, y]]), t.d, 0.75, 2.6, 1.6); k().zachtLijn(g, k().lijnPad([[-o.b.schouder - 20, y + 6], [-20, y + 8]]), t.l, glans ? 0.5 : 0.3, 4, 3); } },
        romp: (g, t, o) => {
          const { zoom, S, b } = o;
          // horizontale vakken: elk vak bolt (licht boven, schaduw op de naad)
          for (let y = 132; y < zoom - 6; y += 24) {
            k().zachtLijn(g, k().lijnPad([[-b.schouder - 20, y], [0, y + 3], [b.schouder + 20, y]]), t.d, 0.75, 2.6, 1.6);
            k().zachtLijn(g, k().lijnPad([[-b.schouder - 20, y + 5], [-20, y + 7]]), k().mix(t.l, '#ffffff', glans ? 0.35 : 0.1), glans ? 0.6 : 0.35, 4, 3);
            k().zachtLijn(g, k().lijnPad([[-b.schouder - 20, y + 15], [0, y + 18], [b.schouder + 20, y + 15]]), t.l, glans ? 0.25 : 0.12, 6, 5);
          }
          rits(g, [[0, 96], [0, zoom]], S, 0.9); trekker(g, 0, 100, 1);
          for (const s of [-1, 1]) zakSpleet(g, [[s * 34, 300], [s * 40, 340]], S, 0.8);
        },
        kraag: (ctx2, o) => {
          const kr = k().glad([[-o.nk - 4, 84], [o.nk + 4, 84], [o.nk + 10, 112], [0, 118], [-o.nk - 10, 112]], false, 1);
          vlakMet(ctx2, kr, o.S, { kern: 0.7, rand: 1.4, boven: 0.3, binnen: (g, t) => { k().zachtLijn(g, k().lijnPad([[-o.nk - 6, 100], [o.nk + 6, 100]]), t.d, 0.6, 2, 1.4); rits(g, [[0, 86], [0, 117]], o.S, 0.9); } });
        },
        mouwO: { eind: 'elastiek', lang: 3, bol: 6, manchet: 13, plooi: 0.6, voor: (g, t, p) => {
          for (let i = 1; i < 7; i++) { const u = i / 7, n = p.as.length - 1, j = Math.min(n - 1, Math.floor(u * n)), f = u * n - j;
            const L1 = [p.L[j][0] + (p.L[j + 1][0] - p.L[j][0]) * f, p.L[j][1] + (p.L[j + 1][1] - p.L[j][1]) * f], R1 = [p.R[j][0] + (p.R[j + 1][0] - p.R[j][0]) * f, p.R[j][1] + (p.R[j + 1][1] - p.R[j][1]) * f];
            k().zachtLijn(g, k().lijnPad([L1, [(L1[0] + R1[0]) / 2, (L1[1] + R1[1]) / 2 + 3], R1]), t.d, 0.7, 2.4, 1.6);
            k().zachtLijn(g, k().lijnPad([[L1[0], L1[1] + 6], [(L1[0] + R1[0]) / 2, (L1[1] + R1[1]) / 2 + 9]]), t.l, glans ? 0.45 : 0.2, 3, 3); }
        } },
      });
    } },
    bodywarmer: { def: (st, m) => ({
      kleur: '#1c1c1f', mat: 'nylon', e: 8, zoom: 392, zoomB: -3, halsPlus: 7, halsY: 98, halsMidden: 100, mouwloos: true, kraagRug: 18,
      rug: (g, t, o) => { for (let y = 140; y < o.zoom - 6; y += 26) { k().zachtLijn(g, k().lijnPad([[-o.b.schouder, y], [0, y + 3], [o.b.schouder, y]]), t.d, 0.7, 2.4, 1.4); k().zachtLijn(g, k().lijnPad([[-o.b.schouder, y + 8], [-10, y + 10]]), t.l, 0.28, 4, 3); } },
      romp: (g, t, o) => {
        const { zoom, S, b } = o;
        for (let y = 140; y < zoom - 6; y += 26) { k().zachtLijn(g, k().lijnPad([[-b.schouder, y], [0, y + 3], [b.schouder, y]]), t.d, 0.7, 2.4, 1.4); k().zachtLijn(g, k().lijnPad([[-b.schouder, y + 8], [-10, y + 10]]), t.l, 0.28, 4, 3); }
        rits(g, [[0, 98], [0, zoom]], S, 0.9); trekker(g, 0, 104, 1);
        for (const s of [-1, 1]) zakSpleet(g, [[s * 32, 304], [s * 38, 344]], S, 0.8);
      },
      kraag: (ctx2, o) => { const kr = k().glad([[-o.nk - 3, 88], [o.nk + 3, 88], [o.nk + 8, 112], [0, 116], [-o.nk - 8, 112]], false, 1); vlakMet(ctx2, kr, o.S, { kern: 0.7, rand: 1.2, boven: 0.25, binnen: (g) => rits(g, [[0, 90], [0, 115]], o.S, 0.9) }); },
    }) },
    parka: {
      eerst: (ctx, m, st) => { const S = stof(st, '#1c1c1f', 'katoen'); kapAchter(ctx, m, S); bontRand(ctx, m); },
      def: (st, m) => ({
        kleur: '#1c1c1f', mat: 'katoen', e: 9, buikRuim: 3, zoom: 478, zoomB: 4, uitloop: 6, halsPlus: 8, halsY: 104, halsMidden: 106, kapRug: true,
        romp: (g, t, o) => {
          const { zoom, S, b } = o;
          // stormklep over de rits met drukknopen
          const kl = k().glad([[-6, 104], [6, 104], [6, zoom, 1], [-6, zoom, 1]], false, 1);
          k().zachtVlak(g, k().verschoven(kl, 1.4, 0), '#000000', 0.35, 1.6);
          k().vlak(g, kl, t.b, 0.9); naad(g, [[6, 104], [6, zoom]], S, 0.4);
          for (let y = 130; y < zoom - 10; y += 46) knoop(g, 0, y, 1.6, t.d);
          // koord in de taille: de stof wordt samengetrokken
          naad(g, [[-b.taille - o.e, 322], [b.taille + o.e, 322]], S, 0.4);
          for (const s of [-1, 1]) for (const dx of [16, 36, 56]) { plooi(g, [[s * dx, 322], [s * (dx + 2), 302]], S, 0.3, 1.6); plooi(g, [[s * dx, 324], [s * (dx + 3), 346]], S, 0.3, 1.6); }
          // twee grote klepzakken op de heup, borstzakken
          for (const s of [-1, 1]) {
            const x = s * 46, y = 380;
            const zak = k().glad([[x - 18, y, 1], [x + 18, y, 1], [x + 18, y + 40, 1], [x - 18, y + 40, 1]], false, 1);
            k().zachtVlak(g, k().verschoven(zak, 1.2, 1.4), '#000000', 0.25, 2);
            naad(g, [[x - 18, y], [x - 18, y + 40], [x + 18, y + 40], [x + 18, y]], S, 0.4);
            const klep = k().glad([[x - 19, y - 4, 1], [x + 19, y - 4, 1], [x + 19, y + 10, 1], [x - 19, y + 10, 1]], false, 1);
            k().zachtVlak(g, k().verschoven(klep, 1, 2), '#000000', 0.3, 1.6);
            k().vlak(g, klep, t.b); naad(g, [[x - 19, y + 8], [x + 19, y + 8]], S, 0.4);
            zakSpleet(g, [[s * 24, 214], [s * 28, 250]], S, 0.6);
          }
          for (const s of [-1, 1]) plooi(g, [[s * 56, 430], [s * 60, zoom - 4]], S, 0.35, 3);
        },
        kraag: (ctx2, o) => {
          const kr = k().glad([[-o.nk - 4, 92], [o.nk + 4, 92], [o.nk + 9, 114], [0, 118], [-o.nk - 9, 114]], false, 1);
          vlakMet(ctx2, kr, o.S, { kern: 0.7, rand: 1, boven: 0.25 });
        },
        mouwO: { eind: 'elastiek', lang: 3, bol: 3, manchet: 13, plooi: 1.2 },
      }),
    },
    gilet: { def: (st, m) => {
      const zijde = st && st.id === 'zijdegilet';
      return ({
        kleur: '#3a3d42', mat: zijde ? 'satijn' : 'wol', e: 1.2, buikRuim: 2, zoom: 360, zoomB: -2, taille: -2, halsPlus: 3, halsY: 112, halsMidden: 112, mouwloos: true, zoomMidden: 14,
        opening: (o) => k().glad([[-o.nk + 2, 108], [o.nk - 2, 108], [6, 236, 1], [-6, 236, 1]], false, 1),
        randOpening: (ctx2, o) => { for (const s of [-1, 1]) slag(ctx2, [[s * (o.nk - 1), 112], [s * 6, 234]], 0.35, 2); },
        romp: (g, t, o) => {
          const { zoom, S } = o;
          naad(g, [[0, 236], [0, zoom + 12]], S, 0.45);
          for (let y = 246; y < zoom; y += 20) knoop(g, 2, y, 1.8, zijde ? '#c9a54a' : k().mix(S.b, '#000000', 0.4));
          // punten onderaan, paspelzakken
          naad(g, [[-o.b.taille - o.e, zoom - 6], [0, zoom + 10], [o.b.taille + o.e, zoom - 6]], S, 0.3);
          for (const s of [-1, 1]) { zakSpleet(g, [[s * 22, 320], [s * 42, 316]], S, 0.5); zakSpleet(g, [[s * 30, 206], [s * 46, 203]], S, 0.4); }
          // de achterkant van een gilet is voering: glans langs de armsgaten
          if (zijde) k().zachtVlak(g, k().ellips(-34, 260, 10, 50), k().mix(t.l, '#ffffff', 0.15), 0.22, 14);
        },
      });
    } },
  };

  // bontrand van de capuchon (parka) en bontkraag: zachte rand met losse haren
  // Bont als haar: lokken langs een lijn, elk met een richting (van de lijn af naar buiten en iets omlaag), in lagen:
  // een donkere onderlaag, middentonen, lichte punten. Op klein formaat alleen de massa.
  function bontLokken(ctx, m, pts, o) {
    const { lijnPad, zachtLijn, rng, rgba, mix } = k();
    const kl = o.kleur || '#8a7a66', dik = o.dik || 9, r = rng(o.zaad || 77);
    zachtLijn(ctx, lijnPad(pts), mix(kl, '#000000', 0.35), 0.9, dik, 2.4);
    zachtLijn(ctx, lijnPad(pts.map((v) => [v[0], v[1] - dik * 0.15])), kl, 0.8, dik * 0.65, 2);
    if (fijn(m) < 1.1) return;
    const n = Math.round((o.n || 220) * Math.min(1.4, fijn(m) / 2));
    const seg = []; let tot = 0;
    for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); tot += l; }
    ctx.save(); ctx.lineCap = 'round';
    for (let laag = 0; laag < 3; laag++) for (let i = 0; i < n / 3; i++) {
      let t = r() * tot, j = 0;
      while (j < seg.length - 1 && t > seg[j]) { t -= seg[j]; j++; }
      const P0 = pts[j], P1 = pts[j + 1], L = seg[j] || 1;
      const dx = (P1[0] - P0[0]) / L, dy = (P1[1] - P0[1]) / L;
      let nx = -dy, ny = dx; if (o.naar && nx * o.naar[0] + ny * o.naar[1] < 0) { nx = -nx; ny = -ny; }
      const off = (r() - 0.5) * dik * 0.8;
      const x = P0[0] + dx * t + nx * off, y = P0[1] + dy * t + ny * off;
      const l = (3.5 + r() * 4.5) * (laag === 0 ? 1.2 : laag === 2 ? 0.7 : 1);
      const hx = nx * 0.7 + dx * (r() - 0.5) * 0.8, hy = ny * 0.7 + 0.45 + dy * (r() - 0.5) * 0.8;
      const kleur = laag === 0 ? mix(kl, '#000000', 0.45) : laag === 1 ? mix(kl, r() < 0.5 ? '#000000' : '#ffffff', 0.15) : mix(kl, '#fff3e0', x < 0 ? 0.5 : 0.3);
      ctx.strokeStyle = rgba(kleur, laag === 2 ? 0.55 : 0.7); ctx.lineWidth = laag === 0 ? 1.1 : laag === 1 ? 0.8 : 0.55;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + hx * l * 0.6, y + hy * l * 0.4, x + hx * l, y + hy * l); ctx.stroke();
    }
    ctx.restore();
  }
  // bontrand van de capuchon van de parka (achter de nek, steekt boven de kraag en over de schouders uit)
  function bontRand(ctx, m) {
    const nk = nekB(m) + 3;
    bontLokken(ctx, m, [[-nk - 16, 126], [-nk - 14, 104], [-nk - 2, 90], [0, 86], [nk + 2, 90], [nk + 14, 104], [nk + 16, 126]], { naar: [0, -1], dik: 8, n: 220, zaad: 77 });
  }

  // Colbert: schouderlijn met vulling, revers, knoop, borstzak, klepzakken, mouwknopen. Varianten: krijtstreep, tweed, fluweel, smoking.
  function colbertDef(st, m) {
    const id = (st && st.id) || 'pakjas';
    const mat = id === 'clubjas' ? 'fluweel' : 'wol';
    const breukY = id === 'smoking' ? 300 : 290;
    return ({
      kleur: '#3a3d42', mat, e: 3.2, buikRuim: 2.4, zoom: 404, zoomB: 1, taille: -3, pad: 4, halsPlus: 7, zoomMidden: 6,
      opening: (o) => k().glad([[-o.nk + 1, 104], [o.nk - 1, 104], [o.nk - 3, 150], [10, 220], [1.2, breukY, 1], [4, breukY + 40], [13, o.zoom + 6], [-13, o.zoom + 6], [-4, breukY + 40], [-1.2, breukY, 1], [-10, 220], [-o.nk + 3, 150]], false, 1),
      randOpening: (ctx2, o) => { for (const s of [-1, 1]) slag(ctx2, [[s * 2, breukY + 4], [s * 5, breukY + 40], [s * 13, o.zoom]], 0.4, 2.4); },
      romp: (g, t, o) => {
        const { S, b } = o;
        if (id === 'tweed') for (const s of [-1, 1]) naad(g, [[s * 10, 240], [s * 2, breukY]], S, 0.2);
        // borstzak (alleen links), klepzakken, voorpandnaad
        zakSpleet(g, [[-50, 196], [-30, 193]], S, 0.5);
        for (const s of [-1, 1]) {
          const x = s * 46, y = 340;
          const klep = k().glad([[x - 15, y, 1], [x + 15, y - 2, 1], [x + 15.5, y + 10, 1], [x - 14.5, y + 12, 1]], false, 1);
          k().zachtVlak(g, k().verschoven(klep, 1, 1.8), '#000000', 0.3, 1.6);
          zakSpleet(g, [[x - 15, y], [x + 15, y - 2]], S, 0.6);
          naad(g, [[x - 14.5, y + 12], [x + 15.5, y + 10]], S, 0.3);
          naad(g, [[s * 36, 214], [s * 38, 300], [s * 40, 336]], S, 0.2);
          plooi(g, [[s * 12, breukY + 4], [s * 30, breukY - 10]], S, 0.4, 1.6);   // trek van de knoop
        }
        knoop(g, 2, breukY + 2, 2.6, id === 'smoking' ? '#0d0d0f' : k().mix(S.b, '#000000', 0.45));
        if (id !== 'smoking') knoop(g, 6, breukY + 42, 2.4, k().mix(S.b, '#000000', 0.45));
        if (S.M === MAT.fluweel) for (const s of [-1, 1]) k().zachtLijn(g, k().lijnPad([[s * 60, 160], [s * 68, 260], [s * 66, 390]]), k().mix(t.l, '#ffffff', 0.12), 0.4, 6, 6);
        void b;
      },
      kraag: (ctx2, o) => {
        for (const s of [-1, 1]) revers(ctx2, m, s, o.S, { nk: o.nk - 2, hy: 108, breed: id === 'clubjas' ? 13 : id === 'krijtjas' ? 22 : 18, gorge: 132, breuk: [1.6, breukY], piek: id === 'smoking' || id === 'krijtjas', satijn: id === 'smoking', knoopsgat: s > 0 });
        // pochet in de borstzak bij top
        if (id === 'pakjas' || id === 'krijtjas') k().vlak(ctx2, k().glad([[-48, 194], [-34, 192], [-36, 186], [-42, 184], [-46, 188]], false, 1), '#d8d4cb', 0.85);
      },
      mouwO: { eind: 'knopen', lang: 1, pad: 4, plooi: 0.7,
        na: id === 'tweed' ? (g, t, p) => { const n = p.as.length - 1, E = p.as[3]; void n; const sgn = E[0] > 0 ? 1 : -1; k().vlak(g, k().ellips(E[0] + 10 * sgn, E[1] + 4, 6, 16, 0.1 * sgn), k().mix(t.b, '#3a2a1a', 0.5), 0.8); } : null },
    });
  }

  /* ================================================================ overjas ==== */
  function overjasDef(def) {
    return Object.assign({ halsPlus: 10, buikRuim: 3, uitloop: 8, onderOok: ['jas'] }, def);
  }
  // achterpand van een lange jas: tussen de benen zie je de binnenkant (voering)
  function achterpand(ctx, m, S, zoom, breed) {
    const a = ankersVoor(m), b = a.b;
    const p = k().glad([[-b.heup + 6, 392, 1], [b.heup - 6, 392, 1], [breed || 34, zoom, 1], [-(breed || 34), zoom, 1]], false, 1);
    k().vorm(ctx, p, k().tonen(k().donker(S.b, 0.3)), { kern: 0.5, rand: 0, onder: 0.5, lijn: 0.8 });
  }
  const OVERJAS = {
    overjas: {
      eerst: (ctx, m, st) => achterpand(ctx, m, stof(st, '#3a3d42', 'wol'), 586),
      def: (st, m) => {
        const bont = st && st.id === 'bontkraag';
        return overjasDef({
          kleur: '#3a3d42', mat: 'wol', e: 8, zoom: 588, zoomB: 14, taille: 2, pad: 1.5, kraagRug: 12,
          opening: (o) => k().glad([[-o.nk + 2, 110], [o.nk - 2, 110], [o.nk + 4, 150], [30, 228], [36, 360], [42, o.zoom + 6], [-42, o.zoom + 6], [-36, 360], [-30, 228], [-o.nk - 4, 150]], false, 1),
          randOpening: (ctx2, o) => { for (const s of [-1, 1]) { slag(ctx2, [[s * 31, 230], [s * 37, 360], [s * 43, o.zoom]], 0.45, 3); k().zachtLijn(ctx2, k().lijnPad([[s * 32, 232], [s * 38, 360], [s * 44, o.zoom]]), o.S.t.l, 0.2, 1.2, 0.8); } },
          romp: (g, t, o) => {
            const { zoom, S } = o;
            for (const s of [-1, 1]) {
              // lange val vanaf de zakken: diepe banen en een lichte rug
              plooi(g, [[s * 58, 430], [s * 62, 500], [s * 64, zoom - 4]], S, 0.55, 3.4);
              plooi(g, [[s * 80, 450], [s * 86, 520], [s * 90, zoom - 4]], S, 0.4, 3);
              // klepzak waar de hand in kan
              const x = s * 60, y = 404;
              const klep = k().glad([[x - 17, y - 2, 1], [x + 17, y + 2, 1], [x + 16.5, y + 14, 1], [x - 17.5, y + 10, 1]], false, 1);
              k().zachtVlak(g, k().verschoven(klep, 1, 2), '#000000', 0.3, 1.8);
              zakSpleet(g, [[x - 17, y - 2], [x + 17, y + 2]], S, 0.8);
              naad(g, [[x - 17.5, y + 10], [x + 16.5, y + 14]], S, 0.3);
            }
            zakSpleet(g, [[-58, 206], [-38, 202]], S, 0.4);
            for (const y of [300, 360, 420]) { knoop(g, -38 - (y - 300) * 0.05, y, 2.6, k().mix(S.b, '#000000', 0.5)); }
          },
          kraag: (ctx2, o) => {
            if (bont) {
              for (const s of [-1, 1]) revers(ctx2, m, s, { t: k().tonen('#7a6a58'), M: MAT.wol, b: '#7a6a58' }, { nk: o.nk, hy: 112, breed: 24, gorge: 150, breuk: [30, 228], sjaal: true });
              bontOver(ctx2, m, o);
            } else for (const s of [-1, 1]) revers(ctx2, m, s, o.S, { nk: o.nk, hy: 112, breed: 28, gorge: 146, breuk: [30, 228] });
          },
          mouwO: { eind: 'zoom', lang: 6, pad: 1.5, plooi: 0.7 },
        });
      },
    },
    trench: {
      eerst: (ctx, m, st) => achterpand(ctx, m, stof(st, '#1c1c1f', st && st.id === 'kasjmier' ? 'wol' : 'katoen'), 590),
      def: (st, m) => {
        const id = (st && st.id) || 'trench';
        const zacht = id === 'kasjmier', regen = id === 'regenjas';
        return overjasDef({
          kleur: id === 'trench' ? '#a8865a' : '#1c1c1f', mat: zacht ? 'wol' : regen ? 'nylon' : 'katoen', e: 8, zoom: 592, zoomB: 16, taille: zacht ? 4 : -2, pad: zacht ? 0 : 1.5, kraagRug: regen ? 26 : 10,
          rug: (g, t, o) => { const band = k().glad([[-o.b.taille - o.e - 6, 318], [o.b.taille + o.e + 6, 318], [o.b.taille + o.e + 6, 332], [-o.b.taille - o.e - 6, 332]], false, 1); k().zachtVlak(g, k().verschoven(band, 0, 2.5), '#000000', 0.35, 2.4); k().vorm(g, band, t, { kern: 0.74, rand: 0, lijn: 0.8, boven: 0.25 }); if (!zacht && !regen) naad(g, [[-o.b.schouder + 6, 150], [-o.b.schouder + 10, 220], [o.b.schouder - 10, 220], [o.b.schouder - 6, 150]], o.S, 0.4); },
          opening: zacht ? (o) => k().glad([[-o.nk + 2, 110], [o.nk - 2, 110], [o.nk + 6, 150], [24, 250], [30, 360], [46, o.zoom + 6], [-46, o.zoom + 6], [-30, 360], [-24, 250], [-o.nk - 6, 150]], false, 1)
            : (o) => k().glad([[-o.nk + 2, 110], [o.nk - 2, 110], [o.nk + 2, 150], [16, 220], [4, 330, 1], [20, 470], [30, o.zoom + 6], [-30, o.zoom + 6], [-20, 470], [-4, 330, 1], [-16, 220], [-o.nk - 2, 150]], false, 1),
          randOpening: (ctx2, o) => { for (const s of [-1, 1]) slag(ctx2, zacht ? [[s * 25, 252], [s * 31, 360], [s * 47, o.zoom]] : [[s * 5, 332], [s * 20, 470], [s * 31, o.zoom]], 0.4, 3); },
          romp: (g, t, o) => {
            const { zoom, S, b, e } = o;
            for (const s of [-1, 1]) { plooi(g, [[s * 54, 400], [s * 60, 500], [s * 64, zoom - 4]], S, 0.5, 3.2); plooi(g, [[s * 82, 420], [s * 88, 520], [s * 92, zoom - 4]], S, 0.35, 3); zakSpleet(g, [[s * 50, 380], [s * 60, 420]], S, 0.8); }
            if (!zacht) {
              // dubbele rij knopen, stormklap op de rechterborst, ceintuur met gesp
              for (const y of [236, 284]) for (const x of [-22, 22]) knoop(g, x, y, 2.4, k().mix(S.b, '#000000', 0.5));
              if (!regen) naad(g, [[-b.schouder + 8, 150], [-56, 214], [-24, 214], [-o.nk - 2, 140]], S, 0.4);
              const band = k().glad([[-b.taille - e - 6, 318], [b.taille + e + 6, 318], [b.taille + e + 6, 332], [-b.taille - e - 6, 332]], false, 1);
              k().zachtVlak(g, k().verschoven(band, 0, 2.5), '#000000', 0.35, 2.4);
              k().vorm(g, band, t, { kern: 0.74, rand: 0, lijn: 0.8, boven: 0.25 });
              const gesp = k().glad([[-14, 315, 1], [4, 315, 1], [4, 335, 1], [-14, 335, 1]], false, 1);
              k().lijn(g, gesp, regen ? '#3a3a3a' : '#5a4a36', 2, 0.9);
              for (const s of [-1, 1]) for (const dx of [12, 30, 50]) { plooi(g, [[s * dx, 318], [s * (dx + 3), 296]], S, 0.3, 1.6); plooi(g, [[s * dx, 333], [s * (dx + 4), 360]], S, 0.35, 1.8); }
            } else {
              // kasjmier: een losse ceintuur die in een knoop hangt, zachte brede plooien
              const band = k().lijnPad([[-b.taille - e - 4, 326], [-12, 330], [6, 328], [b.taille + e + 4, 324]]);
              k().zachtLijn(g, band, t.d, 0.5, 10, 2);
              k().lijn(g, band, t.b, 8, 1);
              k().lijn(g, k().lijnPad([[6, 330], [2, 380], [8, 420]]), t.b, 7, 1);
              k().zachtLijn(g, k().lijnPad([[8, 332], [4, 380], [10, 420]]), t.d, 0.4, 2, 1);
            }
          },
          kraag: (ctx2, o) => {
            if (regen) {
              // kraag omhoog: staat rond de nek
              for (const s of [-1, 1]) {
                const kr = k().glad([[s * (o.nk - 6), 84], [s * (o.nk + 10), 82], [s * (o.nk + 18), 116], [s * (o.nk + 10), 150], [s * (o.nk - 2), 132], [s * (o.nk - 8), 104]], false, 1);
                vlakMet(ctx2, kr, o.S, { kern: s > 0 ? 0.35 : 0.88, rand: 1.4, boven: 0.3, lijn: 1 });
              }
              k().zachtVlak(ctx2, k().ellips(0, 100, o.nk - 4, 10), '#000000', 0.4, 6);
            } else for (const s of [-1, 1]) revers(ctx2, m, s, o.S, { nk: o.nk, hy: 112, breed: zacht ? 24 : 24, gorge: 144, breuk: zacht ? [24, 250] : [16, 220], sjaal: zacht });
          },
          mouwO: { eind: zacht ? 'zoom' : 'manchet', lang: 6, pad: 2, plooi: zacht ? 0.6 : 0.9, na: zacht ? null : (g, t, p) => {
            const n = p.as.length - 1; const band = k().lijnPad([p.L[n - 1].map((v, i) => i ? v + 10 : v), p.R[n - 1].map((v, i) => i ? v + 10 : v)]);
            k().lijn(g, band, t.d, 4, 0.5); k().lijn(g, band, t.b, 3, 1);
          } },
        });
      },
    },
    'leer-lang': {
      eerst: (ctx, m, st) => achterpand(ctx, m, stof(st, '#1c1c1f', 'leer'), 584),
      def: (st, m) => overjasDef({
        kleur: '#1c1c1f', mat: 'leer', e: 7, zoom: 586, zoomB: 12, taille: -1,
        opening: (o) => k().glad([[-o.nk + 2, 110], [o.nk - 2, 110], [o.nk + 2, 150], [26, 250], [32, 380], [40, o.zoom + 6], [-40, o.zoom + 6], [-32, 380], [-26, 250], [-o.nk - 2, 150]], false, 1),
        randOpening: (ctx2, o) => { for (const s of [-1, 1]) { slag(ctx2, [[s * 27, 252], [s * 33, 380], [s * 41, o.zoom]], 0.5, 3); k().zachtLijn(ctx2, k().lijnPad([[s * 28, 254], [s * 34, 380], [s * 42, o.zoom]]), k().mix(o.S.t.l, '#ffffff', 0.3), 0.35, 1, 0.6); } },
        romp: (g, t, o) => {
          const { zoom, S } = o;
          for (const s of [-1, 1]) {
            plooi(g, [[s * 56, 420], [s * 60, 500], [s * 62, zoom - 4]], S, 0.55, 3);
            plooi(g, [[s * 78, 430], [s * 84, 520], [s * 88, zoom - 4]], S, 0.4, 2.6);
            naad(g, [[s * 50, 150], [s * 54, 330], [s * 60, zoom]], S, 0.4);
            zakSpleet(g, [[s * 54, 384], [s * 64, 420]], S, 0.8);
            naad(g, [[-o.b.taille - o.e, 324], [o.b.taille + o.e, 324]], S, 0.35);
          }
          k().zachtVlak(g, k().ellips(-52, 460, 8, 60), k().mix(t.l, '#ffffff', 0.25), 0.35, 8);
        },
        kraag: (ctx2, o) => { for (const s of [-1, 1]) revers(ctx2, m, s, o.S, { nk: o.nk, hy: 112, breed: 30, gorge: 148, breuk: [26, 250] }); },
        mouwO: { eind: 'zoom', lang: 6, plooi: 1.3 },
      }),
    },
  };
  // caban: kort, dubbele rij, dicht. Valt onder snit overjas maar heeft zijn eigen vorm.
  function cabanDef(st, m) {
    return overjasDef({
      kleur: '#1f2a44', mat: 'wol', e: 7, zoom: 470, zoomB: 6, uitloop: 4, pad: 2,
      opening: (o) => k().glad([[-o.nk + 2, 110], [o.nk - 2, 110], [o.nk, 140], [-8, 210, 1], [-o.nk + 2, 150]], false, 1),
      randOpening: () => {},
      romp: (g, t, o) => {
        const { zoom, S } = o;
        naad(g, [[-8, 212], [-14, 300], [-16, zoom]], S, 0.5);
        slag(g, [[-7, 214], [-13, 300], [-15, zoom]], 0.25, 2);
        for (const y of [236, 286, 336]) for (const x of [-30, 22]) knoop(g, x, y, 3, '#15171b', '#5a5e66');
        for (const s of [-1, 1]) { zakSpleet(g, [[s * 50, 360], [s * 56, 410]], S, 0.8); plooi(g, [[s * 60, 420], [s * 64, zoom - 4]], S, 0.4, 3); }
      },
      kraag: (ctx2, o) => { for (const s of [-1, 1]) revers(ctx2, m, s, o.S, { nk: o.nk, hy: 112, breed: s < 0 ? 30 : 24, gorge: 144, breuk: [s < 0 ? -8 : 4, 210] }); },
      mouwO: { eind: 'zoom', lang: 5, pad: 2, plooi: 0.7 },
    });
  }
  function bontOver(ctx, m, o) {
    // brede bontkraag over de schouders: een donkere ondergrond en daarop lokken die van de hals af naar buiten en omlaag vallen
    const { glad, zachtVlak, vorm, tonen } = k();
    const kl = '#8a7a66', T = tonen(k().donker(kl, 0.25));
    for (const s of [-1, 1]) {
      const p = glad([[s * (o.nk - 6), 104], [s * (o.nk + 14), 124], [s * (o.nk + 26), 138], [s * (o.nk + 30), 152], [s * 40, 220], [s * 28, 226], [s * (o.nk + 4), 160], [s * (o.nk - 4), 120]], false, 1);
      vorm(ctx, p, T, { kern: s > 0 ? 0.4 : 0.85, rand: 0, lijn: 0, boven: 0.2 });
      for (const [i, lijn] of [[0, [[s * (o.nk - 4), 116], [s * (o.nk + 12), 130], [s * (o.nk + 22), 146], [s * 36, 214]]], [1, [[s * (o.nk + 2), 128], [s * (o.nk + 12), 162], [s * 32, 218]]], [2, [[s * (o.nk + 6), 128], [s * (o.nk + 18), 144], [s * (o.nk + 26), 180]]]]) {
        bontLokken(ctx, m, lijn, { naar: [s, 0.6], dik: 9, n: 170, zaad: 5 + i * 13 + (s > 0 ? 7 : 0) });
      }
      zachtVlak(ctx, glad([[s * (o.nk + 30), 152], [s * 40, 222], [s * 30, 230], [s * 34, 236], [s * 42, 226]], false, 1), '#000000', 0.25, 3);
    }
  }

  /* ================================================================ van opzij ==== */
  // gedeelde opbouw van opzij. def: kleur, mat, e, zoom, halsX, halsY, uitloop, kraag(ctx, S, a, m) , romp(g,t,..), mouwO, mouwloos,
  // open (voorkant valt open: een donkere lijn), kort mouw
  function zijTeken(ctx, m, stuk, def) {
    const a = ankersZij(m), B = buik(m);
    const S = stof(stuk, def.kleur, def.mat);
    const e = (def.e || 1) + B * (def.buikRuim || 1.5);
    const zoom = def.zoom;
    const pad = rompZ(a, m, { e, zoom, halsX: def.halsX, halsY: def.halsY, uitloop: def.uitloop, blouse: def.blouse, taille: def.taille });
    vlakMet(ctx, pad, S, { kern: 0.72, rand: S.M.rand + 0.6, binnen: (g, t) => {
      patroon(g, S, [-90, 90, 90, zoom + 10], m);
      k().zachtVlak(g, k().ellips(-26 - B * 6, 196, 14, 34), t.l, 0.22 + S.M.glans * 0.3, 12);
      if (S.M.glans > 0.6) { k().zachtVlak(g, k().ellips(-34 - B * 6, 210, 7, 34), k().mix(t.l, '#ffffff', 0.25), 0.45, 7); k().zachtVlak(g, k().ellips(30, 220, 6, 34), t.r, 0.25, 7); }
      // zijnaad en de val onder de arm
      naad(g, [[6, 214], [8, 300], [6, zoom]], S, 0.3);
      plooi(g, [[-34 - B * 10, Math.min(zoom, 380) - 30], [-12, Math.min(zoom, 380) - 44], [12, Math.min(zoom, 380) - 38]], S, 0.35, 2.4);
      if (zoom > 450) { plooi(g, [[14, 420], [18, 500], [20, zoom - 4]], S, 0.45, 3); plooi(g, [[-14, 430], [-16, zoom - 4]], S, 0.3, 3); }
      if (def.romp) def.romp(g, t, { a, S, e, zoom, B });
    } });
    if (def.kraag) def.kraag(ctx, { a, S, e, zoom, B });
    if (def.mouwloos) k().lijn(ctx, k().lijnPad([[-18, 150], [-26, 196], [4, 230], [30, 196], [24, 150]]), S.t.d, 1.6, 0.6);
    if (def.na) def.na(ctx, { a, S, e, zoom, B });
    return S;
  }
  function mouwZijTeken(ctx, m, a, S, o, s) {
    const p = mouwZ(a, m, o, s);
    const n = p.as.length - 1, E = pt(a.elleboog, s), end = p.as[n];
    vlakMet(ctx, p, S, { kern: 0.68, as: 0.04, binnen: (g, t) => {
      if (!o.kort) {
        for (const [dy, d] of [[-10, 0], [2, 1], [14, -1]]) plooi(g, [[E[0] - 18, E[1] + dy], [E[0] + 2 + d * 2, E[1] + dy + 5], [E[0] + 20, E[1] + dy - 3]], S, 0.45 * (o.plooi || 1), 1.6);
        k().zachtVlak(g, k().ellips(p.as[1][0] - 10, p.as[1][1] + 10, 6, 30), t.l, 0.18 + S.M.glans * 0.3, 6);
        k().zachtVlak(g, k().ellips(p.as[3][0] - 10, p.as[3][1], 5, 20), t.l, 0.12 + S.M.glans * 0.25, 5);
        if (o.eind === 'rib' || o.eind === 'elastiek') {
          const h = o.eind === 'rib' ? 11 : 6;
          const band = k().glad([[p.L[n][0], end[1] - h], [p.R[n][0], end[1] - h], [p.R[n][0], end[1] + 2], [p.L[n][0], end[1] + 2]], false, 1);
          ribBand(g, band, S, Math.min(p.L[n][0], p.R[n][0]), Math.max(p.L[n][0], p.R[n][0]), end[1] - h, end[1] + 2, 2.4);
          for (const dy of [-24, -15]) plooi(g, [[p.L[n][0], end[1] + dy], [end[0], end[1] + dy + 3], [p.R[n][0], end[1] + dy - 2]], S, 0.4, 1.4);
        } else if (o.eind === 'knopen' || o.eind === 'manchet') {
          naad(g, [[p.L[n][0], end[1] - 12], [p.R[n][0], end[1] - 12]], S, 0.45);
          if (o.eind === 'knopen') for (let i = 0; i < 4; i++) knoop(g, p.R[n][0] - 4, end[1] - 4 - i * 4, 1.1, t.d);
        }
        if (o.elleboogstuk) k().vlak(g, k().ellips(E[0] + 12, E[1] + 2, 7, 16, 0.2), k().mix(t.b, '#3a2a1a', 0.5), 0.85);
        if (o.streep) { const q = p.as.slice(1).map((v, i) => [v[0] + (p.R[i + 1][0] - v[0]) * 0.75, v[1]]); k().lijn(g, k().lijnPad(q), o.streep, 3, 0.85); }
        if (o.mouwzak) { const [x, y] = p.as[1]; naad(g, [[x - 8, y + 4], [x - 8, y + 30], [x + 9, y + 30], [x + 9, y + 4]], S, 0.4); rits(g, [[x - 6, y + 8], [x + 7, y + 8]], S, 0.6); }
      } else naad(g, [[p.L[n][0], end[1] - 5], [p.R[n][0], end[1] - 5]], S, 0.4);
    } });
    if (o.hemdManchet) k().vlak(ctx, k().glad([[p.L[n][0] + 1, end[1] - 1], [p.R[n][0] - 1, end[1] - 1], [p.R[n][0] - 1.5, end[1] + 4, 1], [p.L[n][0] + 1.5, end[1] + 4, 1]], false, 1), o.hemdManchet);
    return p;
  }
  // kraag van opzij: band om de nek (col, rib, opstaand)
  function kraagZij(ctx, S, top, onder, voorX, achterX, rib) {
    const p = k().glad([[voorX, top + 2], [achterX - 4, top - 2], [achterX + 2, onder - 4], [achterX - 2, onder + 2], [voorX - 3, onder + 4]], false, 1);
    vlakMet(ctx, p, S, { kern: 0.66, rand: 1.2, boven: 0.25, binnen: (g, t) => {
      if (rib) for (let x = voorX - 2; x < achterX + 2; x += 2.4) k().lijn(g, k().lijnPad([[x, top], [x + 1, onder + 3]]), t.d, 0.45, 0.35);
    } });
  }
  // revers van opzij: de rand van de jas die naar voren omslaat, een smalle wig op de borst
  function reversZij(ctx, S, a, m, o) {
    const B = buik(m);
    const p = k().glad([[-12, 114], [6, 110], [22, 116], [26, 134], [0, 142], [-30 - o.e, o.top || 150], [-40 - o.e - B * 2, o.breuk || 230], [-44 - o.e - B * 2, (o.breuk || 230) - 40], [-34, 150]], false, 1);
    vlakMet(ctx, p, S, { kern: 0.55, rand: 1.2, boven: 0.3, lijn: 0.9 });
    slag(ctx, [[-36 - o.e, 160], [-42 - o.e - B * 2, (o.breuk || 230) - 10]], 0.35, 2.4);
  }
  // voorkant open van opzij: een donkere lijn langs de rand en een strook van wat eronder zit
  function voorRandZij(g, S, van, tot, x, B) {
    plooi(g, [[x - B * 8, van], [x - B * 10, (van + tot) / 2], [x - B * 6, tot]], S, 0.5, 2.6);
  }

  const ZIJ = {
    tee: (st, m) => ({ kleur: '#1c1c1f', mat: 'katoen', e: 1.2, zoom: 394, mouw: 'kort', kortL: 0.42, halsX: -14, halsY: 112,
      kraag: (c, o) => kraagZij(c, o.S, 110, 118, -18, 22, true) }),
    hemd: (st, m) => ({ kleur: '#ecebe6', mat: 'jersey', e: 0, zoom: 392, mouw: 'geen', halsX: -18, halsY: 130 }),
    longsleeve: (st, m) => ({ kleur: '#1c1c1f', mat: 'jersey', e: 0.4, zoom: 392, mouwO: { eind: 'zoom', lang: 2 }, kraag: (c, o) => kraagZij(c, o.S, 110, 117, -18, 22, true) }),
    sweater: (st, m) => ({ kleur: '#3a3d42', mat: 'brei', e: 2.6, zoom: 386, blouse: 3, mouwO: { eind: 'rib', lang: 1, bol: 1.5 },
      romp: (g, t, o) => { const band = k().glad([[-90, o.zoom - 12], [90, o.zoom - 12], [90, o.zoom + 2], [-90, o.zoom + 2]], false, 1); ribBand(g, band, o.S, -90, 90, o.zoom - 12, o.zoom + 2, 2.4); },
      kraag: (c, o) => kraagZij(c, o.S, 108, 120, -18, 22, true) }),
    hoodie: (st, m) => ({ kleur: '#1c1c1f', mat: 'katoen', e: 3, zoom: 386, blouse: 4, mouwO: { eind: 'rib', lang: 2, bol: 2 },
      romp: (g, t, o) => {
        const band = k().glad([[-90, o.zoom - 12], [90, o.zoom - 12], [90, o.zoom + 2], [-90, o.zoom + 2]], false, 1); ribBand(g, band, o.S, -90, 90, o.zoom - 12, o.zoom + 2, 2.4);
        const B = o.B, x0 = -44 - B * 12;
        // buidelzak van opzij: de rand van de zak op de buik, de opening schuin
        zakSpleet(g, [[x0 + 6, 300], [x0 + 22, 360]], o.S, 0.8);
        naad(g, [[x0 + 2, 298], [x0 + 6, 300]], o.S, 0.3);
      },
      kraag: (c, o) => {
        // de capuchon ligt in de nek en op de bovenrug
        const S = o.S, v = m.L.val || 0;
        const kap = k().glad([[-10, 112], [4, 94], [26, 92], [46, 110], [50 + v, 136], [40 + v, 152], [18, 146], [0, 130]], false, 1);
        vlakMet(c, kap, S, { kern: 0.7, rand: 1.8, boven: 0.25, binnen: (g, t) => { plooi(g, [[8, 104], [30, 112], [42, 132]], S, 0.45, 2); k().zachtVlak(g, k().ellips(4, 112, 8, 10), '#000000', 0.4, 5); } });
        k().lijn(c, k().lijnPad([[-16, 124], [-20, 150], [-19, 176]]), st && st.id === 'zhoodie' ? S.t.d : '#bdb9b1', 1.5, 0.9);
      } }),
    polo: (st, m) => ({ kleur: '#1c1c1f', mat: st && st.id === 'breipolo' ? 'brei' : 'katoen', e: 1.4, zoom: 392, mouw: 'kort', kortL: 0.4, halsX: -16, halsY: 116,
      kraag: (c, o) => { const p = k().glad([[-20, 108], [16, 104], [22, 116], [4, 122], [-26, 132]], false, 1); vlakMet(c, p, o.S, { kern: 0.6, rand: 0.8, boven: 0.3 }); } }),
    tracktop: (st, m) => { const vel = st && st.id === 'velours'; const S0 = stof(st, '#1c1c1f', 'nylon');
      return ({ kleur: '#1c1c1f', mat: vel ? 'velours' : 'nylon', e: 2, zoom: 388, blouse: 3, halsX: -18, halsY: 100,
        mouwO: { eind: 'rib', lang: 2, streep: vel ? null : (S0.ruw === '#ecebe6' ? '#1c1c1f' : '#d8d6d0') },
        romp: (g, t, o) => { const band = k().glad([[-90, o.zoom - 11], [90, o.zoom - 11], [90, o.zoom + 2], [-90, o.zoom + 2]], false, 1); ribBand(g, band, o.S, -90, 90, o.zoom - 11, o.zoom + 2, 2.4); rits(g, [[-30 - o.e - o.B * 2, 140], [-48 - o.e - o.B * 6, 210], [-42 - o.e - o.B * 12, o.zoom]], o.S, 0.5); zakSpleet(g, [[-30, 320], [-20, 356]], o.S, 0.7); },
        kraag: (c, o) => kraagZij(c, o.S, 90, 112, -20, 22, false) }); },
    overhemd: (st, m) => { const id = (st && st.id) || 'overhemd', los = id === 'katoenhemd' || id === 'zijde' || id === 'designer';
      return ({ kleur: '#ecebe6', mat: id === 'zijde' ? 'zijde' : 'katoen', e: id === 'zijde' ? 2 : 0.6, zoom: los ? 400 : ingestopt(m), halsX: -16, halsY: 108, mouwO: { eind: 'manchet', lang: 4 },
        romp: (g, t, o) => { if (id !== 'zwarthemd') for (let y = 176; y < o.zoom - 6; y += 38) knoop(g, -46 - o.B * 8 + (y > 260 ? o.B * -4 : 0), y, 1.4, k().mix(o.S.b, '#c8c4ba', 0.35)); if (!los) for (const x of [-30, -6, 18]) plooi(g, [[x, o.zoom - 2], [x + 2, o.zoom - 24]], o.S, 0.35, 1.6); naad(g, [[-20, 140], [20, 146]], o.S, 0.3); },
        kraag: (c, o) => { const p = k().glad([[-20, 100], [16, 96], [22, 110], [8, 118], [-24, 128], [-28, 116]], false, 1); vlakMet(c, p, o.S, { kern: 0.6, rand: 0, boven: 0.3 }); } }); },
    col: (st, m) => { const rond = st && st.id === 'kasjmiertrui';
      return ({ kleur: '#1c1c1f', mat: 'brei', e: 1, zoom: 380, halsX: rond ? -16 : -18, halsY: rond ? 112 : 100, mouwO: { eind: 'rib', lang: 2 },
        romp: (g, t, o) => { const band = k().glad([[-90, o.zoom - 8], [90, o.zoom - 8], [90, o.zoom + 2], [-90, o.zoom + 2]], false, 1); ribBand(g, band, o.S, -90, 90, o.zoom - 8, o.zoom + 2, 2.4); },
        kraag: (c, o) => rond ? kraagZij(c, o.S, 110, 117, -18, 22, true) : kraagZij(c, o.S, 88, 126, -22, 26, true) }); },
    // jassen
    bomber: (st, m) => ({ kleur: '#1c1c1f', mat: 'nylon', e: 7, buikRuim: 2.5, zoom: 384, blouse: 5, halsX: -14, halsY: 118,
      mouwO: { eind: 'rib', lang: 2, bol: 3.5, manchet: 13, mouwzak: true },
      romp: (g, t, o) => {
        const band = k().glad([[-90, o.zoom - 15], [90, o.zoom - 15], [90, o.zoom + 2], [-90, o.zoom + 2]], false, 1); ribBand(g, band, o.S, -90, 90, o.zoom - 15, o.zoom + 2, 2.4);
        rits(g, [[-38 - o.e, 130], [-52 - o.e - o.B * 2, 210], [-46 - o.e - o.B * 12, o.zoom]], o.S, 0.55);
        zakSpleet(g, [[-34, 298], [-20, 340]], o.S, 0.8);
        for (const x of [-30, -6, 18]) plooi(g, [[x, o.zoom - 15], [x + 4, o.zoom - 44]], o.S, 0.45, 2);
      },
      kraag: (c, o) => kraagZij(c, o.S, 104, 124, -18, 24, true) }),
    leer: (st, m) => ({ kleur: '#1c1c1f', mat: 'leer', e: 4.5, buikRuim: 2.5, zoom: 394, halsX: -10, halsY: 118, mouwO: { eind: 'zoom', lang: 5, plooi: 1.3 },
      romp: (g, t, o) => { voorRandZij(g, o.S, 236, o.zoom, -40 - o.e, o.B); naad(g, [[14, 150], [16, 260], [14, o.zoom]], o.S, 0.4); rits(g, [[-30, 334], [-12, 326]], o.S, 0.6, '#9d9a93'); naad(g, [[-90, o.zoom - 10], [90, o.zoom - 10]], o.S, 0.4); },
      kraag: (c, o) => reversZij(c, o.S, o.a, m, { e: o.e, breuk: 246 }) }),
    colbert: (st, m) => { const id = (st && st.id) || 'pakjas';
      return ({ kleur: '#3a3d42', mat: id === 'clubjas' ? 'fluweel' : 'wol', e: 3.2, buikRuim: 2.4, zoom: 404, halsX: -10, halsY: 114, taille: 2,
        mouwO: { eind: 'knopen', lang: 1, pad: 4, elleboogstuk: id === 'tweed' },
        romp: (g, t, o) => { naad(g, [[-34, 342], [-6, 340]], o.S, 0.4); zakSpleet(g, [[-34, 342], [-6, 340]], o.S, 0.6); naad(g, [[30, 300], [36, o.zoom]], o.S, 0.4); knoop(g, -44 - o.e - o.B * 12, 292, 2.2, k().mix(o.S.b, '#000000', 0.45)); },
        kraag: (c, o) => reversZij(c, id === 'smoking' ? { t: k().tonen(o.S.b, { glans: 0.9 }), M: MAT.satijn } : o.S, o.a, m, { e: o.e, breuk: 286 }) }); },
    jack: (st, m) => { const id = (st && st.id) || 'windjack', denim = id === 'spijkerjack', su = id === 'suede';
      return ({ kleur: denim ? '#2f5596' : su ? '#94562b' : '#1c1c1f', mat: denim ? 'denim' : su ? 'suede' : 'nylon', e: denim ? 3.5 : su ? 4 : 6, zoom: denim ? 380 : 386, blouse: id === 'windjack' ? 4 : 0, halsX: -12, halsY: 112,
        mouwO: { eind: denim ? 'knopen' : id === 'windjack' ? 'elastiek' : 'zoom', lang: 3, bol: id === 'windjack' ? 2.5 : 0 },
        romp: (g, t, o) => {
          if (denim) { naad(g, [[-90, o.zoom - 14], [90, o.zoom - 14]], o.S, 0.5, true); naad(g, [[-30, 166], [30, 176]], o.S, 0.45, true); naad(g, [[-40, 186], [-40, 214], [-18, 216], [-18, 186]], o.S, 0.5, true); }
          if (id === 'windjack') { rits(g, [[-30 - o.e, 110], [-52 - o.e - o.B * 2, 210], [-46 - o.e - o.B * 12, o.zoom]], o.S, 0.5); naad(g, [[-90, o.zoom - 8], [90, o.zoom - 8]], o.S, 0.4); }
          else voorRandZij(g, o.S, 160, o.zoom, -44 - o.e, o.B);
          zakSpleet(g, [[-30, 310], [-22, 348]], o.S, 0.7);
        },
        kraag: (c, o) => id === 'windjack' ? kraagZij(c, o.S, 90, 116, -22, 24, false) : reversZij(c, o.S, o.a, m, { e: o.e, breuk: 200 }) }); },
    donsjas: (st, m) => { const glans = st && st.id === 'kadedons';
      return ({ kleur: '#1c1c1f', mat: glans ? 'zijde' : 'nylon', e: 11, buikRuim: 3, zoom: glans ? 378 : 400, blouse: 3, halsX: -18, halsY: 96,
        mouwO: { eind: 'elastiek', lang: 3, bol: 6, manchet: 13, plooi: 0.6 },
        romp: (g, t, o) => { for (let y = 132; y < o.zoom - 6; y += 24) { k().zachtLijn(g, k().lijnPad([[-90, y], [0, y + 3], [90, y]]), t.d, 0.75, 2.6, 1.6); k().zachtLijn(g, k().lijnPad([[-90, y + 6], [-10, y + 8]]), k().mix(t.l, '#ffffff', glans ? 0.35 : 0.1), glans ? 0.55 : 0.3, 4, 3); } },
        kraag: (c, o) => kraagZij(c, o.S, 84, 118, -24, 28, false) }); },
    bodywarmer: (st, m) => ({ kleur: '#1c1c1f', mat: 'nylon', e: 8, zoom: 392, halsX: -18, halsY: 98, mouwloos: true,
      romp: (g, t) => { for (let y = 140; y < 386; y += 26) { k().zachtLijn(g, k().lijnPad([[-90, y], [0, y + 3], [90, y]]), t.d, 0.7, 2.4, 1.4); k().zachtLijn(g, k().lijnPad([[-90, y + 8], [-10, y + 10]]), t.l, 0.25, 4, 3); } },
      kraag: (c, o) => kraagZij(c, o.S, 88, 116, -22, 26, false) }),
    parka: (st, m) => ({ kleur: '#1c1c1f', mat: 'katoen', e: 9, buikRuim: 3, zoom: 478, uitloop: 6, halsX: -16, halsY: 104,
      mouwO: { eind: 'elastiek', lang: 3, bol: 3, manchet: 13 },
      romp: (g, t, o) => {
        naad(g, [[-90, 322], [90, 322]], o.S, 0.4);
        const zak = k().glad([[-40, 380, 1], [-4, 380, 1], [-4, 420, 1], [-40, 420, 1]], false, 1); k().zachtVlak(g, k().verschoven(zak, 1, 1.4), '#000000', 0.25, 2);
        naad(g, [[-40, 380], [-40, 420], [-4, 420], [-4, 380]], o.S, 0.4); naad(g, [[-41, 390], [-3, 390]], o.S, 0.4);
      },
      kraag: (c, o) => {
        const S = o.S, v = m.L.val || 0;
        const kap = k().glad([[-16, 110], [2, 90], [28, 88], [50, 108], [54 + v, 138], [42 + v, 156], [16, 148], [-4, 130]], false, 1);
        vlakMet(c, kap, S, { kern: 0.7, rand: 1.8, boven: 0.25 });
        bontLokken(c, m, [[-16, 114], [2, 90], [28, 86], [50, 104]], { naar: [0, -1], dik: 9, n: 160, zaad: 41 });
        kraagZij(c, S, 92, 114, -22, 22, false);
      } }),
    gilet: (st, m) => { const zijde = st && st.id === 'zijdegilet';
      return ({ kleur: '#3a3d42', mat: zijde ? 'satijn' : 'wol', e: 1.2, zoom: 360, halsX: -24, halsY: 134, mouwloos: true,
        romp: (g, t, o) => { for (let y = 246; y < o.zoom; y += 20) knoop(g, -44 - o.B * 10, y, 1.6, zijde ? '#c9a54a' : k().mix(o.S.b, '#000000', 0.4)); } }); },
    // overjassen
    overjas: (st, m) => { const bont = st && st.id === 'bontkraag', caban = st && st.id === 'caban';
      return ({ kleur: caban ? '#1f2a44' : '#3a3d42', mat: 'wol', e: 8, buikRuim: 3, zoom: caban ? 470 : 588, uitloop: caban ? 4 : 8, halsX: -6, halsY: 118,
        mouwO: { eind: 'zoom', lang: 6, pad: 1.5, plooi: 0.7 },
        romp: (g, t, o) => {
          if (!caban) voorRandZij(g, o.S, 230, o.zoom, -46 - o.e, o.B);
          else for (const y of [236, 286, 336]) knoop(g, -50 - o.e - o.B * 10, y, 2.6, '#15171b', '#5a5e66');
          zakSpleet(g, [[-38, 404], [-4, 408]], o.S, 0.8);
          if (!caban) k().zachtLijn(g, k().lijnPad([[48, 470], [50, o.zoom - 2]]), '#000000', 0.5, 1.2, 0.6);     // split
        },
        kraag: (c, o) => bont ? (kraagZij(c, { t: k().tonen('#6a5c4c'), M: MAT.wol }, 100, 150, -40, 34, false), bontLokken(c, m, [[-38, 150], [-30, 112], [0, 100], [30, 112], [34, 146]], { naar: [1, 0.2], dik: 16, n: 220, zaad: 23 })) : reversZij(c, o.S, o.a, m, { e: o.e, breuk: caban ? 210 : 230 }) }); },
    trench: (st, m) => { const id = (st && st.id) || 'trench', zacht = id === 'kasjmier', regen = id === 'regenjas';
      return ({ kleur: id === 'trench' ? '#a8865a' : '#1c1c1f', mat: zacht ? 'wol' : regen ? 'nylon' : 'katoen', e: 8, buikRuim: 3, zoom: 592, uitloop: 8, halsX: -6, halsY: 118, taille: zacht ? 0 : 3,
        mouwO: { eind: zacht ? 'zoom' : 'manchet', lang: 6, pad: 2 },
        romp: (g, t, o) => {
          if (!zacht) { const band = k().glad([[-90, 318], [90, 318], [90, 332], [-90, 332]], false, 1); k().zachtVlak(g, k().verschoven(band, 0, 2.5), '#000000', 0.35, 2.4); k().vorm(g, band, t, { kern: 0.7, rand: 0, lijn: 0.8, boven: 0.25 }); for (const y of [236, 284]) knoop(g, -50 - o.e - o.B * 6, y, 2.2, k().mix(o.S.b, '#000000', 0.5)); }
          else voorRandZij(g, o.S, 250, o.zoom, -46 - o.e, o.B);
          zakSpleet(g, [[-34, 384], [-24, 420]], o.S, 0.8);
          k().zachtLijn(g, k().lijnPad([[48, 470], [50, o.zoom - 2]]), '#000000', 0.5, 1.2, 0.6);
        },
        kraag: (c, o) => regen ? kraagZij(c, o.S, 82, 140, -22, 34, false) : reversZij(c, o.S, o.a, m, { e: o.e, breuk: zacht ? 250 : 220 }) }); },
    'leer-lang': (st, m) => ({ kleur: '#1c1c1f', mat: 'leer', e: 7, buikRuim: 3, zoom: 586, uitloop: 8, halsX: -6, halsY: 118, mouwO: { eind: 'zoom', lang: 6, plooi: 1.3 },
      romp: (g, t, o) => { voorRandZij(g, o.S, 250, o.zoom, -46 - o.e, o.B); naad(g, [[14, 150], [18, 330], [20, o.zoom]], o.S, 0.4); k().zachtLijn(g, k().lijnPad([[48, 470], [50, o.zoom - 2]]), '#000000', 0.5, 1.2, 0.6); k().zachtVlak(g, k().ellips(-30, 470, 6, 60), k().mix(t.l, '#ffffff', 0.25), 0.35, 8); },
      kraag: (c, o) => reversZij(c, o.S, o.a, m, { e: o.e, breuk: 250 }) }),
  };

  /* ================================================================ van achteren ==== */
  // De rug: hetzelfde silhouet, zonder sluiting, zakken en revers. Een middennaad en een split bij jassen, de pas bij een overhemd,
  // de capuchon die op de rug ligt, en de kraag om de nek (over het achterhoofd heen getekend, dus laag gehouden).
  function rugTeken(ctx, m, a, S, pad, def, o) {
    const { lijnPad, zachtLijn, glad } = k();
    const b = a.b, zoom = o.zoom, nk = o.nk;
    vlakMet(ctx, pad, S, { kern: 0.74, binnen: (g, t) => {
      patroon(g, S, [-b.schouder - 20, 96, b.schouder + 20, zoom + 10], m);
      k().zachtVlak(g, k().ellips(-40, 200, 26, 50), t.l, 0.12 + S.M.glans * 0.12, 18);
      // schouderbladen en de holte van de rug
      for (const s of [-1, 1]) { plooi(g, [[s * 12, 250], [s * 34, 236], [s * (b.borst - 4), 214]], S, 0.3, 2.4); plooi(g, [[s * 16, Math.min(zoom, 390) - 30], [s * 40, Math.min(zoom, 390) - 52]], S, 0.3, 2.4); }
      if (def.rugNaad !== false && (def.opening || zoom > 400)) naad(g, [[0, 130], [0, zoom]], S, 0.35);
      if (zoom > 420) { zachtLijn(g, lijnPad([[0, zoom - 120], [0, zoom]]), '#000000', 0.5, 1.4, 0.6); plooi(g, [[-30, 440], [-34, zoom - 4]], S, 0.4, 3); plooi(g, [[30, 440], [34, zoom - 4]], S, 0.4, 3); }
      if (def.pas) naad(g, [[-b.schouder + 6, 160], [0, 166], [b.schouder - 6, 160]], S, 0.35);
      if (def.rug) def.rug(g, t, o);
    } });
    // kraag of halsband van achteren
    const hoog = def.kraagRug || 8;
    const band = glad([[-nk + 2, 112 - hoog], [0, 110 - hoog], [nk - 2, 112 - hoog], [nk + 6, 122], [0, 126], [-nk - 6, 122]], false, 1);
    vlakMet(ctx, band, { t: toon(S, -0.06), M: S.M }, { kern: 0.7, rand: 0.8, boven: 0.25, lijn: 0.8 });
    if (def.kapRug) {
      const kap = glad([[-nk - 18, 116], [-nk - 10, 104], [nk + 10, 104], [nk + 18, 116], [nk + 10, 176], [0, 200], [-nk - 10, 176]], false, 1);
      vlakMet(ctx, kap, S, { kern: 0.72, rand: 1.2, boven: 0.2, binnen: (g) => { plooi(g, [[-10, 120], [-4, 170], [0, 196]], S, 0.45, 2.4); naad(g, [[0, 106], [0, 198]], S, 0.35); } });
    }
  }

  /* ================================================================ mouwen (fase arm) ==== */
  // De mouw van een stuk voor één arm, in elk aanzicht. Van opzij: s = +1 de nabije arm, −1 de verre (donkerder, m.ver).
  function armVan(ctx, m, stuk, s, defV, defZ, plek) {
    if (m.kant === 'zij') {
      const d = defZ;
      if (!d || d.mouwloos || d.mouw === 'geen') return;
      const S = stof(stuk, d.kleur, d.mat, m), B = buik(m);
      const e = ((d.e || 1) + B * (d.buikRuim || 1.5)) * 0.7;
      const o = Object.assign({ e }, d.mouwO || {}, d.mouw === 'kort' ? { kort: d.kortL || 0.38 } : {});
      mouwZijTeken(ctx, m, m.a, S, o, s);
      zetMouwTot(m, s, o.kort ? -999 : (o.lang || 0));
      return;
    }
    const d = defV;
    if (!d || d.mouwloos || d.mouw === 'geen') return;
    const S = stof(stuk, d.kleur, d.mat, m), B = buik(m);
    const eR = plek === 'bovenlijf' ? (d.e || 1) + B * 1.5 : (d.e || 4) + B * (d.buikRuim || 2.5);
    const e = eR * (plek === 'bovenlijf' ? 0.7 : 0.75);
    const romp = { e: eR, pad: d.pad || 0, hy: d.halsY || (plek === 'bovenlijf' ? 112 : 116), nk: nekB(m) + (d.halsPlus || (plek === 'bovenlijf' ? 3 : 7)) };
    const o = Object.assign({ e, lang: plek === 'bovenlijf' ? 0 : 3, romp }, d.mouwO || {}, d.mouw === 'kort' ? { kort: d.kortL || 0.35, eind: d.kortEind || 'zoom' } : {});
    if (m.kant === 'achter') o.na = null;
    if (!o.kort && typeof m.heeft === 'function' && BOVEN_PLEK[plek].some((pl) => { const x = m.heeft(pl); return x && !/gilet|bodywarmer/.test((x.snit || '') + ' ' + (x.id || '')); })) o.bedekt = true;
    // helemaal bedekt: de mouw erover is minstens zo lang en zo ruim (zelfde arm), dan tekenen we deze mouw niet
    if (o.bedekt && m.kant !== 'zij' && mouwOver(m, plek, o, eR)) { zetMouwTot(m, s, o.lang || 0); return; }
    mouwTeken(ctx, m, m.a, s, S, o);
    schouderLap(ctx, m, s, S, d, plek, romp, o);
    if (m.kant !== 'achter') zakLip(ctx, m, s, S, d, plek);
    zetMouwTot(m, s, o.kort ? -999 : (o.lang || 0));
  }
  // Ligt over deze mouw een mouw die hem helemaal bedekt (lange mouw, minstens zo lang en zo ruim)? Dan zie je hem nergens.
  function mouwOver(m, plek, o, eR) {
    for (const pl of BOVEN_PLEK[plek]) {
      const x = m.heeft(pl);
      if (!x) continue;
      const bv = bronVan(x);
      if (!bv) continue;
      let d;
      try { d = bv.naam === 'overjas' && x.id === 'caban' ? cabanDef(x, m) : bv.bron.def(x, m); } catch (e) { continue; }
      if (!d || d.mouwloos || d.mouw === 'geen' || d.mouw === 'kort') continue;
      const mo = d.mouwO || {}, eB = (d.e || 4) + buik(m) * (d.buikRuim || 2.5);
      const langB = mo.lang != null ? mo.lang : 3, ruimB = mo.manchet != null ? mo.manchet : 99;
      if (langB >= (o.lang || 0) && eB >= eR - 0.01 && (o.manchet == null || ruimB >= o.manchet) && !(mo.bol < 0)) return true;
    }
    return false;
  }
  // De schouder over de mouwkop: het stuk romp boven de mouwnaad opnieuw, zodat het silhouet de schouderlijn van de romp is en
  // de mouw op het schouderpunt begint (alleen het buitenste stuk met mouwen, en alleen als de arm hangt).
  function schouderLap(ctx, m, s, S, d, plek, R0, oM) {
    const a = m.a, r = a.rust || a, Sw = a.schouder[R(s)], E = a.elleboog[R(s)];
    if (E[1] < Sw[1] + 80) return;
    if (typeof m.heeft === 'function' && BOVEN_PLEK[plek].some((p) => { const x = m.heeft(p); return x && !/gilet|bodywarmer/.test(x.snit || ''); })) return;
    // (B1) de lap ligt op de romp: teken hem in het assenstelsel van de romp (die zakt, kantelt en ademt in een beweging)
    ctx.save();
    if (wortel.OW && wortel.OW.Man && wortel.OW.Man.inRomp && a.romp) wortel.OW.Man.inRomp(ctx, a);
    const pad = rompV(r, { e: R0.e, hals: R0.nk, halsY: R0.hy, zoom: 400, pad: R0.pad });
    const Sx = Math.abs(r.schouder.l[0]), sy = r.schouder.l[1];
    const naadPts = [[Sx + 30, sy - 2], [Sx + 15, sy + 2], [Sx + 6, sy + 12], [Sx - 3, sy + 30], [Sx - 12, sy + 44]];
    const knip = k().glad([[Sx - 22, 60, 1], [Sx + 44, 60, 1]].concat(naadPts.map((v, i) => (i === 0 ? [v[0] + 14, v[1], 1] : v)), [[Sx - 22, sy + 50, 1]]).map((v) => [v[0] * s, v[1], v[2]]), false, 1);
    // B4 (ronde 3): de mouwkop steekt aan de buitenkant een paar eenheden buiten de romplijn. De lap is daarom romp ÉN mouwkop
    // samen (één vlak, één verloop); de omtrek is alleen de buitenrand van die twee, zodat er geen puntje blijft waar de naad
    // de romplijn snijdt.
    let mouw = null;
    try { mouw = oM ? mouwV(r, m, s, oM) : null; } catch (e) { mouw = null; }
    ctx.save(); ctx.clip(knip);
    if (mouw) {
      // twee vlakken met hetzelfde verloop (zelfde bb) lopen naadloos in elkaar over
      vlakMet(ctx, mouw, S, { bb: pad.bb, kern: 0.74, lijn: 0, rand: 0 });
      vlakMet(ctx, pad, S, { bb: pad.bb, kern: 0.74, lijn: 0, rand: 0 });
      const buiten = (p, ander) => { const z = new Path2D(); z.rect(-2000, -2000, 4000, 4000); z.addPath(ander); ctx.save(); ctx.clip(z, 'evenodd'); k().omtrek(ctx, p, S.t.k, 1, 0.85); ctx.restore(); };
      buiten(pad, mouw); buiten(mouw, pad);
    } else vlakMet(ctx, pad, S, { bb: pad.bb, kern: 0.74 });
    ctx.restore();
    // de mouwnaad, alleen binnen de romp
    ctx.save(); ctx.clip(pad);
    naad(ctx, naadPts.slice(1).map((v) => [v[0] * s, v[1]]), S, 0.45);
    slag(ctx, naadPts.slice(1).map((v) => [v[0] * s, v[1] + 2]), 0.18, 2.4);
    ctx.restore();
    ctx.restore();
  }
  // Hand in de zak: de rand van de zak van het buitenste stuk valt over de pols, met de schaduw van de opening eronder.
  const BOVEN_PLEK = { bovenlijf: ['jas', 'overjas'], jas: ['overjas'], overjas: [] };
  function zakLip(ctx, m, s, S, d, plek) {
    if (!m.handVorm || m.handVorm[R(s)] !== 'zak') return;
    if (typeof m.heeft === 'function' && BOVEN_PLEK[plek].some((p) => m.heeft(p))) return;
    const W = m.a.pols[R(s)], zoom = d.zoom || 390;
    if (zoom < W[1] + 6) return;                       // de jas is te kort: de hand zit in de broekzak (PC7)
    const { glad, zachtVlak, zachtLijn, lijnPad, vorm } = k();
    const w = (m.b ? m.b.pols : 11) + 7, x = W[0], y = W[1] + 2;
    zachtVlak(ctx, glad([[x - w, y + 2], [x + w, y - 2], [x + w, y + 9], [x - w, y + 13]], false, 1), '#000000', 0.45, 3);
    const lip = glad([[x - w - 2 * s, y - 1 + 2 * s], [x + w + 2 * s, y - 1 - 2 * s], [x + w + 2 * s, y + 6 - 2 * s], [x - w - 2 * s, y + 6 + 2 * s]], false, 1);
    vorm(ctx, lip, S.t, { kern: s > 0 ? 0.55 : 0.8, rand: 0.8, lijn: 0.9, boven: 0.25 });
    zachtLijn(ctx, lijnPad([[x - w, y - 0.6 + 2 * s], [x + w, y - 0.6 - 2 * s]]), S.t.l, 0.3, 0.9, 0.5);
  }
  function zetMouwTot(m, s, v) {
    if (!m.mouwTot) return;
    const kk = R(s);
    m.mouwTot[kk] = Math.max(m.mouwTot[kk] == null || m.mouwTot[kk] === 0 ? -999 : m.mouwTot[kk], v);
  }

  /* ================================================================ aanmelden ==== */
  const PLEK = {};
  for (const n of Object.keys(BOVEN)) PLEK[n] = 'bovenlijf';
  for (const n of Object.keys(JAS)) PLEK[n] = 'jas';
  for (const n of Object.keys(OVERJAS)) PLEK[n] = 'overjas';
  const LAAG = (Man.LAAG && Man.LAAG.bovenlijf != null) ? Man.LAAG : { bovenlijf: 30, jas: 40, overjas: 50 };
  /* ---------------------------------------------------------------- wat een jas erover verbergt (B4, tekentijd) ---- */
  // Draagt hij over dit stuk een jas of overjas met mouwen, dan zie je van het stuk eronder alleen wat door de opening van die
  // jas valt, wat onder de zoom uitkomt en de hals. De romp eronder tekenen we dan alleen daar (knippad): dezelfde pixels, maar
  // de verborgen plooien, zakken en revers kosten geen rastertijd meer. Van achteren zie je alleen zoom en hals.
  let KLAD = null;
  const klad = () => KLAD || (KLAD = (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1, 1) : document.createElement('canvas')).getContext('2d'));
  function bronVan(st) {
    if (!st) return null;
    const naam = [st.id, st.snit].find((n) => n && (BOVEN[n] || JAS[n] || OVERJAS[n]));
    return naam ? { naam, bron: BOVEN[naam] || JAS[naam] || OVERJAS[naam] } : null;
  }
  // rechthoek met dezelfde draairichting als het pad p (nonzero: de vlakken tellen dan op, nooit tegen elkaar weg)
  function rechthoek(pad, x0, y0, x1, y1, mee) {
    if (mee) { pad.moveTo(x0, y0); pad.lineTo(x1, y0); pad.lineTo(x1, y1); pad.lineTo(x0, y1); }
    else { pad.moveTo(x0, y0); pad.lineTo(x0, y1); pad.lineTo(x1, y1); pad.lineTo(x1, y0); }
    pad.closePath();
  }
  function zichtVan(m, plek) {
    if (m.kant === 'zij' || typeof m.heeft !== 'function' || !BOVEN_PLEK[plek]) return null;
    const uit = [];
    for (const pl of BOVEN_PLEK[plek]) {
      const x = m.heeft(pl);
      if (!x) continue;
      const bv = bronVan(x);
      if (!bv) return null;                                      // onbekende snit: niets weglaten
      let d;
      try { d = bv.naam === 'overjas' && x.id === 'caban' ? cabanDef(x, m) : bv.bron.def(x, m); } catch (e) { return null; }
      if (!d || d.mouwloos || d.mouw === 'geen' || d.mouw === 'kort' || /gilet|bodywarmer/.test(bv.naam)) continue;
      const a = ankersVoor(m), b = a.b, B = buik(m);
      const nk = nekB(m) + (d.halsPlus || 7), e = (d.e || 4) + B * (d.buikRuim || 2.5), zoom = d.zoom;
      const hy = d.halsY || 116, onder = Math.min(zoom, d.blouse ? zoom - 20 : zoom) - 14;
      const pad = new Path2D();
      let mee = true;
      if (m.kant !== 'achter' && d.opening) {
        let gat;
        try { gat = d.opening({ a, b, nk, e, zoom, S: stof(x, d.kleur, d.mat), B }); } catch (er) { return null; }
        // draairichting van de opening: tel hem op bij een rechthoek eromheen; valt een punt erbinnen dan weg, dan draait hij tegen
        const t = new Path2D(); t.addPath(gat); rechthoek(t, -2000, -2000, 2000, 4000, true);
        const g = klad(); let punt = null;
        for (let y = 100; y < zoom + 6 && !punt; y += 4) if (g.isPointInPath(gat, 0, y)) punt = [0, y];
        if (!punt) return null;
        mee = g.isPointInPath(t, punt[0], punt[1], 'nonzero');
        // een fractie ruimer (vier verschoven kopieën), zodat de zachte rand van de jas over het stuk eronder valt zoals voorheen
        for (const [dx, dy] of [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) pad.addPath(gat, new DOMMatrix([1, 0, 0, 1, dx, dy]));
      }
      rechthoek(pad, -2000, onder, 2000, 4000, mee);              // wat onder de zoom uitkomt
      rechthoek(pad, -2000, -2000, 2000, hy + 12, mee);           // de hals
      uit.push(pad);
    }
    return uit.length ? uit : null;
  }
  function metZicht(ctx, m, plek, teken) {
    let z = null;
    try { z = zichtVan(m, plek); } catch (e) { z = null; }
    if (!z) return teken();
    ctx.save();
    for (const p of z) ctx.clip(p);
    ZICHT = z;
    try { return teken(); } finally { ZICHT = null; ctx.restore(); }
  }

  const SNITTEN = {};
  for (const [naam, plek] of Object.entries(PLEK)) {
    const bron = BOVEN[naam] || JAS[naam] || OVERJAS[naam];
    const caban = (st) => naam === 'overjas' && st && st.id === 'caban';
    const defV = (st, m) => (caban(st) ? cabanDef(st, m) : bron.def(st, m));
    const defZ = (st, m) => ZIJ[naam](st, m);
    const def = {
      plek, laag: LAAG[plek],
      voor: (ctx, m, st) => metZicht(ctx, m, plek, () => (plek === 'bovenlijf' ? shirtVoor : jasVoor)(ctx, m, st, defV(st, m))),
      zij: (ctx, m, st) => zijTeken(ctx, m, st, defZ(st, m)),
      arm: (ctx, m, st, s) => armVan(ctx, m, st, s, m.kant === 'zij' ? null : defV(st, m), m.kant === 'zij' ? defZ(st, m) : null, plek),
    };
    if (bron.eerst) def.eerst = (ctx, m, st) => { if (m.kant !== 'zij' && m.kant !== 'achter' && !caban(st)) bron.eerst(ctx, m, st); };
    SNITTEN[naam] = def;
  }
  Man.snitBoven = { SNITTEN, stof, rompV, mouwV, rompZ, mouwZ, buis, plooi, naad, rits, knoop };
  if (typeof Man.snit === 'function') for (const [n, d] of Object.entries(SNITTEN)) Man.snit(n, d);
  else { Man.wachtrij = Man.wachtrij || []; for (const [n, d] of Object.entries(SNITTEN)) Man.wachtrij.push([n, d]); }
}(typeof globalThis !== 'undefined' ? globalThis : this));
