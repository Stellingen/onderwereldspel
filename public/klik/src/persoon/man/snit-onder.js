/* De man, kleermaker onder (PC7, 18 december): broeken en riemen, en het gereedschap voor alles onder de taille.
 *
 * Snitten (namen uit de catalogus, plek broek): jeans, jogging, cargo, pantalon, skinny. Plek riem: riem.
 * Het stuk-id kiest binnen een snit de uitvoering (spijker met slijtplekken, donkerjeans zonder, trackbroek met streep,
 * velbroek met glans, krijtbroek met strepen, smokingbroek met bies, witlinnen met kreukels ...). `stuk` = {id, c, c2, mat, pat}.
 *
 * Een pijp is een buis langs heup → knie → enkel. Hij wordt in rust gesneden (de ankers van Man.ankers) en elk punt gaat door
 * `buig`: het bovenbeen draait om de heup, het onderbeen om de knie, zoals de ankers in m.a het zeggen. Zet PC5 de knie en de
 * enkel in een stap, dan lopen broek, plooien en naden vanzelf mee. Van voren en van opzij (hij kijkt naar links).
 *
 * Registratie: OW.Man.snit(naam, { plek, laag, voor(ctx, m, stuk), zij(ctx, m, stuk) }). Zonder register: Man.wachtrij.
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const { mix, rgba, donker, licht, tonen, glad, ellips, lijnPad, zachtVlak, zachtLijn, omtrek, lijn, vlak, vorm } = Man.k;

  /* ================================================================ kleur ==== */
  // Kopie van de paletten van het model (gedeeld/persoon/persoon.js STOF en METAAL), zodat de tekenaar los kan laden.
  const STOF = { zwart: '#1c1c1f', antraciet: '#3a3d42', grijs: '#7c7f84', lichtgrijs: '#b9bbbe', wit: '#ecebe6', room: '#e6dcc4',
    zand: '#c8b48e', kameel: '#a8865a', marine: '#1f2a44', blauw: '#2f5596', lichtblauw: '#8fb0d4', petrol: '#1f5a63', staalblauw: '#4d6a82',
    grijsblauw: '#6b7a8f', paars: '#4e3a6e', lila: '#9a88b8', rood: '#a3262a', bordeaux: '#5e1d2a', oudroze: '#c48a8f', roze: '#d9779a',
    koraal: '#d96a55', oranje: '#d9792b', mosterd: '#c79a2e', geel: '#e0c043', flessengroen: '#1f4a35', olijf: '#5b5f32', kaki: '#8f8a5c',
    mos: '#6b7a3c', mint: '#9cc7b0', bruin: '#5a3b26', cognac: '#94562b', roest: '#9a4a24' };
  const METAAL = { goud: '#c9a54a', rose: '#c98f74', zilver: '#c0c4c8', staal: '#8a9096' };
  function hexVan(k, std) {
    if (!k) return std;
    if (typeof k === 'object') return k.c || hexVan(k.id, std);
    if (k[0] === '#') return k;
    const P = wortel.OW.Persoon;
    if (P && P.STOF && P.STOF[k]) return P.STOF[k].c;
    return STOF[k] || METAAL[k] || std;
  }
  // Stoffen in het spel zijn ingetogen: verzadiging omlaag, iets donkerder; wit is gebroken.
  function stofKleur(stuk, std, o) {
    let h = hexVan(stuk && stuk.c, std);
    const f = o && o.verzadig != null ? o.verzadig : 0.72;
    h = Man.k.verzadig(h, f);
    if (o && o.donker) h = donker(h, o.donker);
    if (kleurId(stuk && stuk.c) === 'wit' || h === Man.k.verzadig(STOF.wit, f)) h = mix(h, '#c9c2b4', 0.25);
    if (o && o.ver) h = donker(h, 0.3);
    return h;
  }
  const kleurId = (k) => (k && typeof k === 'object' ? k.id : k);
  const isLeer = (stuk) => stuk && (stuk.mat === 'leer' || stuk.mat === 'lak');

  /* ================================================================ been en buigen ==== */
  const R = (s) => (s > 0 ? 'l' : 'r');
  // Kies het anker van been s. Van voren en van achteren: het anker aan de kant van het scherm waar s wijst (dan maakt het niet uit
  // hoe .l en .r van achteren liggen); van opzij: .l = nabij (s = +1), .r = ver.
  function kies(a, naam, s, zij) {
    const v = a[naam]; if (!v) return null;
    if (!v.l || !v.r) return v;
    if (zij) return v[R(s)];
    return (v.l[0] - v.r[0]) * s >= 0 ? v.l : v.r;
  }
  // De rust van het model (canoniek): daar zijn de snitten op gesneden. Van opzij voor beide benen de nabije kant.
  const RUST = new Map();
  function rust(m, kant) {
    const L = m.L || Man.LEEFTIJD[m.trap != null ? m.trap : 1];
    const sl = Man.LEEFTIJD.indexOf(L) + kant + (Man.LEEFTIJD.indexOf(L) < 0 ? JSON.stringify(L) : '');
    if (!RUST.has(sl)) RUST.set(sl, (Man.rustAnkers || Man.ankers)(L, kant));
    return RUST.get(sl);
  }
  const hoek = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  const lengte = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
  const stap = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // Een bot van P0→Q0 (rust) naar P→Q (houding): draaien, en langs het bot rekken of krimpen (van voren verkort een stap
  // het been); dwars blijft de maat gelijk, zodat de pijp niet dunner of dikker wordt.
  function bot(P0, Q0, P1, Q1) {
    const a0 = hoek(P0, Q0), a1 = hoek(P1, Q1), k = lengte(P1, Q1) / lengte(P0, Q0);
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    return (p) => {
      const dx = p[0] - P0[0], dy = p[1] - P0[1];
      const l = (dx * c0 + dy * s0) * k, d = -dx * s0 + dy * c0;
      return [P1[0] + l * c1 - d * s1, P1[1] + l * s1 + d * c1];
    };
  }
  // Geeft been s (±1) met een functie f die een punt in rust naar de houding brengt, en de voet (draai om de enkel).
  function been(m, s, kant) {
    const k = kant || (m.kant === 'zij' ? 'zij' : 'voor');
    const r = rust(m, k === 'achter' ? 'voor' : k), a = m.a || r, zij = k === 'zij';
    const sr = zij ? 1 : s;                     // de snit van opzij is op het nabije been gesneden
    const H0 = kies(r, 'heup', sr, zij), K0 = kies(r, 'knie', sr, zij), A0 = kies(r, 'enkel', sr, zij), T0 = kies(r, 'teen', sr, zij);
    const H = kies(a, 'heup', s, zij) || H0, K = kies(a, 'knie', s, zij) || K0, A = kies(a, 'enkel', s, zij) || A0, T = kies(a, 'teen', s, zij) || T0;
    const vh = a.voetHoek && a.voetHoek[R(s)] != null ? a.voetHoek[R(s)] : hoek(A, T) - hoek(A0, T0);
    const gelijk = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
    const stil = gelijk(H, H0) && gelijk(K, K0) && gelijk(A, A0) && !vh;
    const dH = [H[0] - H0[0], H[1] - H0[1]];
    const dij = bot(H0, K0, H, K), scheen = bot(K0, A0, K, A);
    const f = stil ? (p) => p : (p) => {
      const y = p[1];
      const d = dij(p), sc = scheen(p);
      const wS = stap(K0[1] - 18, K0[1] + 18, y), wB = 1 - stap(H0[1] - 4, H0[1] + 36, y);
      let x = d[0] * (1 - wS) + sc[0] * wS, yy = d[1] * (1 - wS) + sc[1] * wS;
      x = x * (1 - wB) + (p[0] + dH[0]) * wB; yy = yy * (1 - wB) + (p[1] + dH[1]) * wB;
      return p.length > 2 ? [x, yy, p[2]] : [x, yy];
    };
    // oud model zonder .r van opzij: het verre been een stap (10) naar achter
    const los = zij && s < 0 && !(a.knie && a.knie.r);
    return { f, H, K, A, T, H0, K0, A0, T0, voet: vh, stil, r, a, kant: k, los };
  }
  const P = (B, pts) => pts.map(B.f);
  const pad = (B, pts) => glad(P(B, pts), false, 1);
  const lp = (B, pts) => lijnPad(P(B, pts));

  /* ================================================================ snitmaten ==== */
  // Per snit: ruimte e, wijd (extra onderbeen), zoom (y van de zoom), boord (jogging), top (y van de band), ophoping, vouw.
  const MAAT = {
    jeans: { e: 2.5, wijd: 0, zoom: 731, top: 334, band: 10, ophoping: 3 },
    'jeans-donker': { e: 1.5, wijd: -0.5, zoom: 729, top: 332, band: 10, ophoping: 2 },
    jogging: { e: 5, wijd: 3, zoom: 717, top: 326, band: 13, boord: 11, ophoping: 2 },
    cargo: { e: 4.5, wijd: 2, zoom: 731, top: 332, band: 10, ophoping: 3 },
    pantalon: { e: 2, wijd: 0, zoom: 735, top: 326, band: 9, ophoping: 1, vouw: true },
    linnen: { e: 4, wijd: 2, zoom: 733, top: 328, band: 9, ophoping: 2, vouw: false },
    skinny: { e: 0.5, wijd: -2.5, zoom: 727, top: 332, band: 9, ophoping: 3 },
  };
  function maatVan(snit, stuk) {
    const id = stuk && stuk.id;
    if (snit === 'jeans' && id === 'donkerjeans') return MAAT['jeans-donker'];
    if (snit === 'pantalon' && id === 'witlinnen') return MAAT.linnen;
    return MAAT[snit] || MAAT.jeans;
  }

  /* ================================================================ van voren ==== */
  function pijpVoorPunten(m, s, o) {
    const a = rust(m, 'voor'), b = a.b, e = o.e, w = o.wijd || 0;
    const K = kies(a, 'knie', s), A = kies(a, 'enkel', s), kx = Math.abs(K[0]), ky = K[1], ax = Math.abs(A[0]);
    const z = o.zoom, top = o.top;
    const x = (v) => v * s;
    const midT = ((b.taille + b.heup) / 2 + e + 1.5);
    // B4 (ronde 3): het been is van heup tot enkel recht. Buitenkant één rechte lijn van de heup naar de enkel (met een fractie dij
    // erbij), binnenkant één rechte lijn van de lies naar de enkel; zo knikt de knie niet naar binnen en lopen de kuiten niet uit,
    // en is de dij breder dan de kuit.
    const zt = z - 16, oH = b.heup + e, oA = ax + 19 + e * 1.1 + w, iA = ax - 16 - e - w * 0.8;
    const buiten = (y) => oH + (oA - oH) * (y - 388) / (zt - 388) + 1.6 * Math.max(0, Math.sin(Math.PI * (y - 400) / (ky - 400)));
    const iT = buiten(ky - 72) - (b.dij + 18 + e * 1.6 + w * 0.4);   // binnenkant boven: de dij is breder dan de knie
    const binnen = (y) => iT + (iA - iT) * (y - (ky - 72)) / (zt - (ky - 72));
    let pts = [
      [x(0.4), top, 1], [x(b.taille + e + 1), top], [x(midT), (top + 384) / 2], [x(oH), 388], [x(buiten(432)), 432],
      [x(buiten(ky - 70)), ky - 70], [x(buiten(ky - 10) + w * 0.6), ky - 10], [x(buiten(ky + 34) + w * 0.8), ky + 34], [x(buiten(ky + 92) + w), ky + 92],
    ];
    if (o.boord) {
      // jogging: de pijp loopt wijd door en wordt bij de enkel in een boord opgevangen; de stof hoopt zich erboven op
      pts = pts.concat([[x(ax + 20 + e + w), z - o.boord - 16], [x(ax + 17 + e), z - o.boord - 3], [x(ax + 13), z - o.boord + 1], [x(ax + 12.5), z - 1],
        [x(ax + 12), z, 1], [x(ax - 10), z + 1, 1], [x(ax - 10.5), z - 1], [x(ax - 11), z - o.boord + 1], [x(ax - 15 - e * 0.5), z - o.boord - 3], [x(ax - 18 - e * 0.7 - w), z - o.boord - 16]]);
    } else {
      // de zoom breekt op de schoen: voor in het midden een fractie lager dan aan de zijkanten
      pts = pts.concat([[x(ax + 19 + e * 1.1 + w), z - 16], [x(ax + 20 + e * 1.1 + w), z - 1, 1], [x(ax + 2), z + 4], [x(ax - 17 - e * 1.1 - w * 0.8), z, 1], [x(ax - 16 - e - w * 0.8), z - 16]]);
    }
    pts = pts.concat([[x(binnen(ky + 52) - w * 0.6), ky + 52], [x(binnen(ky - 6) - w * 0.4), ky - 6], [x(binnen(ky - 72)), ky - 72], [x(8), 432], [x(2.4), 414], [x(0.4), 404, 1]]);
    return pts;
  }

  // De band met lussen, gulp en zakken; tekent over beide pijpen heen.
  function bandVoor(ctx, m, o, t, stuk, snit) {
    const a = rust(m, 'voor'), b = a.b, e = o.e, top = o.top, bh = o.band;
    const B = been(m, 1, 'voor'), Bm = been(m, -1, 'voor');
    const wt = b.taille + e + 1;
    const fijn = m.fijn == null ? 3 : m.fijn;
    // band: volgt de taille, iets breder naar de heup
    const band = glad([[-wt, top, 1], [wt, top, 1], [wt + 0.8, top + bh, 1], [0, top + bh + 0.6], [-wt - 0.8, top + bh, 1]], false, 1);
    if (snit === 'jogging') {
      // elastische band met koord: geribd, rimpels waar het elastiek trekt
      vorm(ctx, band, t, { kern: 0.76, rand: 1, lijn: 0.8, boven: 0.2, binnen: (g) => {
        if (fijn > 1.2) for (let x = -wt + 2; x < wt; x += 3.4) zachtLijn(g, lijnPad([[x, top + 1], [x + 0.6, top + bh - 1]]), t.d, 0.35, 0.9, 0.6);
        zachtLijn(g, lijnPad([[-wt, top + bh - 0.5], [wt, top + bh - 0.5]]), t.d, 0.6, 1.4, 1);
      } });
      // koord
      const kd = mix(t.b, '#d8d4cb', stuk && stuk.id === 'velbroek' ? 0.15 : 0.55);
      lijn(ctx, lijnPad([[-4, top + 6], [-6, top + 22], [-5, top + 34]]), kd, 1.5, 0.95);
      lijn(ctx, lijnPad([[4, top + 6], [7, top + 20], [8, top + 31]]), kd, 1.5, 0.95);
      for (const [x, y] of [[-5, top + 35], [8, top + 32]]) vlak(ctx, ellips(x, y, 1.3, 2.2), mix(kd, '#000', 0.35));
      for (const xx of [-3.5, 3.5]) vlak(ctx, ellips(xx, top + 5.5, 1.3, 1.3), '#000000', 0.5);
      // de stof onder de band in rimpels
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) zachtLijn(ctx, lijnPad([[s * (10 + i * 13), top + bh + 1], [s * (12 + i * 13), top + bh + 9]]), t.d, 0.3, 1.4, 1.2);
      return;
    }
    vorm(ctx, band, t, { kern: 0.76, rand: 1, lijn: 0.8, boven: 0.25 });
    const draad = snit === 'jeans' || snit === 'cargo' ? mix(t.l, '#c8a874', stuk && stuk.id === 'donkerjeans' ? 0.25 : 0.55) : t.l;
    const dA = snit === 'jeans' ? 0.55 : 0.25;
    if (fijn > 1) {
      lijn(ctx, lijnPad([[-wt + 1, top + 1.6], [wt - 1, top + 1.6]]), draad, 0.4, dA * 0.8);
      ctx.save(); ctx.setLineDash([1.4, 1.2]);
      lijn(ctx, lijnPad([[-wt + 1, top + bh - 1.6], [wt - 1, top + bh - 1.6]]), draad, 0.45, dA, 'butt');
      ctx.restore();
    }
    zachtLijn(ctx, lijnPad([[-wt, top + bh + 0.6], [wt, top + bh + 0.6]]), t.d, 0.55, 1.4, 0.8);
    // lussen
    for (const xx of [-(wt - 9), -(wt * 0.5), wt * 0.5, wt - 9]) {
      const l = glad([[xx - 2, top - 0.6, 1], [xx + 2, top - 0.6, 1], [xx + 2.2, top + bh + 3.2, 1], [xx - 2.2, top + bh + 3.2, 1]], false, 1);
      vorm(ctx, l, t, { kern: 0.8, rand: 0, lijn: 0.6, boven: 0.3 });
    }
    // knoop of haak
    if (snit === 'jeans' || snit === 'cargo' || snit === 'skinny') {
      vlak(ctx, ellips(1.5, top + bh / 2, 2.6, 2.6), snit === 'skinny' ? '#1a1816' : '#6d6150');
      vlak(ctx, ellips(1.1, top + bh / 2 - 0.5, 1.6, 1.6), snit === 'skinny' ? '#4a4640' : '#b4a68a', 0.9);
    } else {
      zachtLijn(ctx, lijnPad([[0, top + 1], [0, top + bh - 1]]), t.d, 0.8, 0.9, 0.3);
    }
    // gulp: middennaad en de J-naad op zijn linkerhelft (rechts op het scherm)
    zachtLijn(ctx, lp(B, [[0.8, top + bh + 1], [0.6, 380], [0.6, 404]]), t.d, 0.7, 1.1, 0.6);
    const gulp = [[1, top + bh + 1], [12, top + bh + 2], [12.5, 374], [10, 392], [2, 402]];
    zachtLijn(ctx, lp(B, gulp), t.d, 0.55, 1.2, 0.7);
    if (fijn > 1.2 && (snit === 'jeans' || snit === 'cargo')) {
      ctx.save(); ctx.setLineDash([1.3, 1.1]); lijn(ctx, lp(B, gulp.map((q) => [q[0] + 1.6, q[1] + (q[1] > 390 ? 1.4 : 0)])), draad, 0.45, 0.55, 'butt'); ctx.restore();
    } else zachtLijn(ctx, lp(B, gulp.map((q) => [q[0] + 1.2, q[1]])), t.l, 0.2, 0.9, 0.5);
    // zakken
    for (const s of [-1, 1]) {
      const Bs = s > 0 ? B : Bm;
      if (snit === 'pantalon' || snit === 'skinny') {
        // schuine steekzak
        const z = [[s * (wt - 15), top + bh + 1], [s * (b.heup + e - 2), 386]];
        zachtLijn(ctx, lp(Bs, z), t.d, 0.75, 1.2, 0.5);
        zachtLijn(ctx, lp(Bs, z.map((q) => [q[0] - s * 1.4, q[1] + 0.6])), t.l, 0.3, 0.8, 0.4);
      } else {
        // jeans: gebogen zakopening tot de zijnaad
        const z = [[s * (wt - 24), top + bh + 1], [s * (wt - 20), top + bh + 14], [s * (wt - 10), top + bh + 26], [s * (b.heup + e - 0.5), top + bh + 31]];
        zachtVlak(ctx, glad(P(Bs, z.concat([[s * (b.heup + e), top + bh], [s * (wt - 24), top + bh]])), false, 1), t.s, 0.3, 2);
        zachtLijn(ctx, lp(Bs, z), t.d, 0.8, 1.3, 0.5);
        zachtLijn(ctx, lp(Bs, z.map((q) => [q[0] - s * 1.6, q[1] + 1])), t.l, 0.3, 0.8, 0.4);
        if (fijn > 1.2) { ctx.save(); ctx.setLineDash([1.3, 1.1]); lijn(ctx, lp(Bs, z.map((q) => [q[0] - s * 2.4, q[1] + 1.6])), draad, 0.4, 0.5, 'butt'); ctx.restore(); }
        // muntzakje op zijn rechterhelft (links op het scherm)
        if (s < 0 && snit === 'jeans' && fijn > 1.4) {
          ctx.save(); ctx.setLineDash([1.2, 1]); lijn(ctx, lp(Bs, [[-(wt - 22), top + bh + 7], [-(wt - 12), top + bh + 6], [-(wt - 9), top + bh + 17]]), draad, 0.4, 0.45, 'butt'); ctx.restore();
        }
      }
    }
  }

  function pijpVoor(ctx, m, s, o, t, stuk, snit) {
    const B = been(m, s, 'voor'), a = rust(m, 'voor'), b = a.b;
    const K = kies(a, 'knie', s), A = kies(a, 'enkel', s), kx = Math.abs(K[0]), ky = K[1], ax = Math.abs(A[0]);
    const e = o.e, w = o.wijd || 0, z = o.zoom, x = (v) => v * s;
    const id = stuk && stuk.id;
    const fijn = m.fijn == null ? 3 : m.fijn;
    const p = pad(B, pijpVoorPunten(m, s, o));
    const glans = isLeer(stuk) || id === 'velbroek' || id === 'smokingbroek';
    const achter = m.kant === 'achter';
    vorm(ctx, p, t, { kern: s > 0 ? 0.6 : 0.8, rand: 2, as: (B.voet || 0) * 0, binnen: (g) => {
      // licht op de dij en de scheen, schaduw aan de binnenkant
      zachtVlak(g, glad(P(B, [[x(kx - 6), 440], [x(kx + 14), 440], [x(kx + 12), ky - 10], [x(kx - 8), ky - 10]]), false, 1), t.l, s < 0 ? 0.24 : 0.12, 12);
      zachtVlak(g, glad(P(B, [[x(kx - 22), 420], [x(kx - 12), 430], [x(kx - 14), ky + 120], [x(kx - 24), ky + 120]]), false, 1), t.d, 0.3, 9);
      // lies: plooien van het kruis schuin naar de heup (van achteren: de plooien onder het zitvlak en achter de knie)
      if (achter) {
        for (const [dy, al] of [[-4, 0.5], [5, 0.42], [13, 0.3]]) {
          zachtLijn(g, lp(B, [[x(kx - 20), ky + dy], [x(kx - 8), ky + dy + 4], [x(kx + 4), ky + dy - 1], [x(kx + 18), ky + dy + 3]]), t.d, al, 1.6, 1.3);
          zachtLijn(g, lp(B, [[x(kx - 19), ky + dy - 2.6], [x(kx - 8), ky + dy + 1.4], [x(kx + 4), ky + dy - 3.6]]), t.l, al * 0.4, 1.2, 1);
        }
      }
      for (const [y0, l, al] of (achter ? [] : [[410, 22, 0.5], [420, 28, 0.42], [432, 20, 0.3]])) {
        zachtLijn(g, lp(B, [[x(5), y0], [x(5 + l * 0.6), y0 - 8], [x(5 + l), y0 - 18]]), t.d, al, 1.6, 1.4);
        zachtLijn(g, lp(B, [[x(6), y0 - 2.4], [x(5 + l * 0.6), y0 - 10.5]]), t.l, al * 0.4, 1.2, 1);
      }
      // knie: stof trekt rond de knieschijf, plooien achter de knie lopen naar de zijkanten
      for (const [dy, dx, al] of (achter ? [] : [[-12, 0, 0.32], [-2, 2, 0.4], [8, 0, 0.3]])) {
        zachtLijn(g, lp(B, [[x(kx - 18 + dx), ky + dy + 3], [x(kx - 4 + dx), ky + dy - 1], [x(kx + 10), ky + dy + 2], [x(kx + 20), ky + dy - 2]]), t.d, al, 1.4, 1.4);
      }
      zachtVlak(g, ellips(...B.f([x(kx - 2), ky - 4]), 9, 10), t.l, glans ? 0.3 : 0.16, 6);
      // ophoping boven de zoom of de boord
      // ophoping: korte, ongelijke plooien die van de zijkant schuin naar binnen lopen, niet over de hele breedte
      const yb = o.boord ? z - o.boord - 4 : z - 6;
      const OPH = [[-16, -4, 0, 0.32], [3, 15, -8, 0.26], [-12, 1, -17, 0.2], [-2, 13, -25, 0.16]];
      for (let i = 0; i < (o.ophoping || 0) + (o.boord ? 1 : 0) && i < OPH.length; i++) {
        const [x0, x1, dy, al] = OPH[i], sp = o.boord ? 1.25 : 1, y = yb + dy;
        zachtLijn(g, lp(B, [[x(ax + x0 * sp), y + 2.4], [x(ax + (x0 + x1) / 2 * sp), y - 1.2], [x(ax + x1 * sp), y + 1]]), t.d, al + 0.06, 1.9, 1.8);
        zachtLijn(g, lp(B, [[x(ax + x0 * sp + 1), y - 0.6], [x(ax + (x0 + x1) / 2 * sp), y - 3.8]]), t.l, al * 0.55, 1.6, 1.6);
      }
      // zijnaad langs de buitenkant
      const naad = [[x(b.heup + e - 2.2), 392], [x(b.heup - 3 + e), 432], [x(kx + b.dij - 7.5 + e), ky - 70], [x(kx + 22.5 + e + w * 0.6), ky - 10], [x(kx + 21.5 + e + w), ky + 34], [x(kx + 19.5 + e + w), ky + 92], [x(ax + 16.5 + e + w), z - 16], [x(ax + 17 + e + w), z - 2]];
      if (snit === 'jogging') {
        if (id === 'trackbroek') {
          // streep van heup tot enkel, in de tweede kleur of gebroken wit
          const sk = stuk && stuk.c2 ? stofKleur({ c: stuk.c2 }, '#d8d4cb') : mix('#d8d4cb', t.b, 0.15);
          const st = naad.slice(0, 7).map((q) => [q[0] - s * 1.5, q[1]]);
          zachtLijn(g, lp(B, st), sk, 0.95, 3.4, 0.4);
          zachtLijn(g, lp(B, st.map((q) => [q[0] + s * 0.6, q[1]])), mix(sk, '#ffffff', 0.3), 0.4, 1.1, 0.3);
        } else zachtLijn(g, lp(B, naad.slice(0, 7)), t.d, 0.45, 1, 0.6);
        // boord bij de enkel: geribd
        const bo = glad(P(B, [[x(ax + 13.5), z - o.boord], [x(ax - 11.5), z - o.boord], [x(ax - 11), z + 1], [x(ax + 12.5), z + 1]]), false, 1);
        vlak(g, bo, t.s, 0.45);
        if (fijn > 1.2) for (let i = -10; i < 12; i += 2.4) lijn(g, lp(B, [[x(ax + i), z - o.boord + 1], [x(ax + i * 0.98), z]]), t.d, 0.45, 0.4);
        zachtLijn(g, lp(B, [[x(ax + 14), z - o.boord], [x(ax - 12), z - o.boord]]), t.d, 0.6, 1.2, 0.6);
        if (id === 'velbroek') {
          // velours: zachte glans op de bolle delen
          zachtVlak(g, glad(P(B, [[x(kx - 2), 444], [x(kx + 14), 450], [x(kx + 12), ky - 30], [x(kx - 2), ky - 30]]), false, 1), mix(t.l, '#ffffff', 0.25), 0.4, 8);
          zachtVlak(g, ellips(...B.f([x(kx + 4), ky + 70]), 6, 30), mix(t.l, '#ffffff', 0.2), 0.32, 7);
        }
        return;
      }
      if (snit === 'cargo') {
        // grote zak met klep en balg op de dij, aan de buitenkant
        const zx = kx + 6, zy = 474;
        const zak = [[x(zx), zy], [x(zx + 21 + e), zy + 1], [x(zx + 21 + e), zy + 52], [x(zx + 1), zy + 54]];
        zachtVlak(g, glad(P(B, zak.map((q) => [q[0] + s * 1.6, q[1] + 2])), false, 1), '#000000', 0.35, 2.4);
        vorm(g, glad(P(B, zak), false, 1), t, { kern: s > 0 ? 0.55 : 0.85, rand: 0, lijn: 0.7, binnen: (g2) => {
          zachtLijn(g2, lp(B, [[x(zx + 10), zy + 12], [x(zx + 11), zy + 50]]), t.d, 0.35, 1.4, 1.4);
        } });
        const klep = [[x(zx - 1), zy - 2], [x(zx + 22 + e), zy - 1], [x(zx + 22 + e), zy + 11], [x(zx - 1), zy + 12]];
        vorm(g, glad(P(B, klep), false, 1), t, { kern: 0.8, rand: 0, lijn: 0.7, boven: 0.3 });
        zachtLijn(g, lp(B, [[x(zx), zy + 12.6], [x(zx + 21 + e), zy + 11.6]]), '#000000', 0.45, 1.6, 1.2);
        for (const dx of [5, 16]) vlak(g, ellips(...B.f([x(zx + dx + e * 0.3), zy + 8]), 1.3, 1.1), t.d, 0.9);
        // kniestuk met dubbel stiksel (werkbroek) of naad over de knie (cargo)
        if (id === 'werkbroek') {
          const kn = [[x(kx - 19), ky - 22], [x(kx + 21 + e), ky - 24], [x(kx + 21 + e), ky + 30], [x(kx - 18), ky + 32]];
          vorm(g, glad(P(B, kn), false, 1), tonen(donker(t.b, 0.12)), { kern: 0.75, rand: 0, lijn: 0.7 });
          if (fijn > 1.2) { g.save(); g.setLineDash([1.2, 1]); lijn(g, glad(P(B, kn.map((q) => [q[0] * 0.98 + s * 0.6, q[1] + (q[1] < ky ? 2 : -2)])), false, 1), mix(t.l, '#b8a070', 0.4), 0.4, 0.5, 'butt'); g.restore(); }
        } else zachtLijn(g, lp(B, [[x(kx - 22), ky - 16], [x(kx + 2), ky - 20], [x(kx + 24 + e), ky - 16]]), t.d, 0.5, 1, 0.5);
      }
      if (snit === 'jeans' || snit === 'cargo' || snit === 'skinny') {
        zachtLijn(g, lp(B, naad), t.d, 0.45, 1.2, 0.6);
        if (fijn > 1.2 && snit !== 'skinny') {
          g.save(); g.setLineDash([1.3, 1.1]);
          lijn(g, lp(B, naad.map((q) => [q[0] - s * 1.4, q[1]])), mix(t.l, '#c8a874', id === 'donkerjeans' ? 0.25 : 0.5), 0.4, 0.45, 'butt');
          g.restore();
        }
      }
      if (snit === 'jeans' && id !== 'donkerjeans' && !achter) {
        // verschoten denim: lichter op de dij en de knie, snorretjes bij het kruis, een slijtplek op de knie
        const vt = mix(t.l, '#d8e0ea', 0.3);
        zachtVlak(g, glad(P(B, [[x(kx - 10), 436], [x(kx + 14), 440], [x(kx + 10), ky - 18], [x(kx - 8), ky - 22]]), false, 1), vt, 0.22, 14);
        zachtVlak(g, ellips(...B.f([x(kx), ky + 2]), 11, 15), vt, 0.22, 8);
        for (let i = 0; i < 3; i++) {
          const y0 = 404 + i * 7;
          zachtLijn(g, lp(B, [[x(9 + i * 1.5), y0], [x(16 + i * 2.5), y0 - 3], [x(24 + i * 3), y0 - 5 - i]]), vt, 0.14 - i * 0.03, 2.4, 2.4);
        }
        if (fijn > 1.6) {
          zachtVlak(g, ellips(...B.f([x(kx - 3), ky - 2]), 6, 3.6), mix(vt, '#ffffff', 0.4), 0.45, 1.6);
          for (let i = 0; i < 4; i++) lijn(g, lp(B, [[x(kx - 8), ky - 4 + i * 1.3], [x(kx + 2), ky - 4 + i * 1.3]]), '#e6e8ea', 0.35, 0.45);
        }
        // zoom: omgeslagen met stiksel
        zachtLijn(g, lp(B, [[x(ax + 20 + e), z - 4], [x(ax + 2), z + 0.5], [x(ax - 17 - e), z - 3.5]]), vt, 0.3, 1, 0.6);
      }
      if (snit === 'skinny' && isLeer(stuk)) {
        // leer: lange glanslijnen langs de dij en het scheenbeen, naden over de knie
        zachtLijn(g, lp(B, [[x(kx - 4), 430], [x(kx + 2), 500], [x(kx + 2), ky - 20]]), mix(t.l, '#ffffff', 0.35), 0.55, 2.6, 1.6);
        zachtLijn(g, lp(B, [[x(kx + 2), ky + 16], [x(ax + 2), z - 40]]), mix(t.l, '#ffffff', 0.25), 0.45, 2, 1.4);
        zachtLijn(g, lp(B, [[x(kx - 22), ky - 26], [x(kx), ky - 30], [x(kx + 24), ky - 26]]), t.d, 0.5, 1, 0.5);
      }
      if (snit === 'pantalon') {
        // de vouw: een scherpe lichte rug met een schaduw ernaast, van de bandplooi tot de zoom
        const vouw = [[x(kx - 20), top0(o) + 12], [x(kx - 8), 430], [x(kx), ky], [x(ax), z - 2]];
        if (o.vouw) {
          if (achter) vouw[0] = [x(kx - 10), 430];
          zachtLijn(g, lp(B, vouw), t.l, id === 'pakbroek' || id === 'krijtbroek' ? 0.55 : 0.4, 1.1, 0.5);
          zachtLijn(g, lp(B, vouw.map((q) => [q[0] + s * 1.6, q[1]])), t.d, 0.35, 1.2, 0.8);
        }
        zachtLijn(g, lp(B, naad), t.d, 0.3, 1, 0.8);
        if (id === 'smokingbroek') {
          // satijnen bies langs de zijnaad
          zachtLijn(g, lp(B, naad.map((q) => [q[0] - s * 1.2, q[1]])), mix(t.b, '#7a7f88', 0.35), 0.9, 2.6, 0.4);
          zachtLijn(g, lp(B, naad.map((q) => [q[0] - s * 0.6, q[1]])), '#c4c8cc', 0.45, 0.8, 0.3);
        }
        if (stuk && stuk.pat === 'krijtstreep' && fijn > 0.8) {
          // krijtstreep: dunne lichte lijnen die de pijp volgen
          const sk = mix(t.b, '#cfd2d4', 0.45);
          for (let i = -3; i <= 4; i++) {
            const d = i * 7;
            lijn(g, lp(B, [[x(kx + d - 18 + Math.abs(d) * 0.2), 340], [x(kx + d * 0.96 - 6), 430], [x(kx + d * 0.84), ky], [x(ax + d * 0.7), z]]), sk, 0.35, 0.5);
          }
        }
        if (id === 'witlinnen' || id === 'chino') {
          // linnen en katoen kreuken: korte zachte plooien over de hele pijp
          const r = Man.k.rng(id === 'witlinnen' ? 17 + s : 31 + s);
          const n = id === 'witlinnen' ? 9 : 4;
          for (let i = 0; i < n; i++) {
            const yy = 450 + r() * 250, xx = kx - 14 + r() * 30, l = 8 + r() * 10, h = (r() - 0.5) * 0.7;
            zachtLijn(g, lp(B, [[x(xx), yy], [x(xx + l * Math.cos(h)), yy + l * Math.sin(h)]]), t.d, 0.3, 1.3, 1.2);
            zachtLijn(g, lp(B, [[x(xx), yy - 2], [x(xx + l * Math.cos(h) * 0.8), yy - 2 + l * Math.sin(h)]]), t.l, 0.25, 1, 1);
          }
        }
      }
    } });
  }
  const top0 = (o) => o.top + o.band;

  function broekKleur(snit, stuk, ver) {
    const std = { jeans: '#2f5596', jogging: '#7c7f84', cargo: '#5b5f32', pantalon: '#3a3d42', skinny: '#1c1c1f' }[snit];
    let col = stofKleur(stuk, std);
    if (snit === 'jeans') col = mix(col, '#3a4250', stuk && stuk.id === 'donkerjeans' ? 0.15 : 0.28);  // denim: gedempt
    if (ver) col = donker(col, 0.35);
    const glans = isLeer(stuk) ? 1 : stuk && stuk.id === 'velbroek' ? 0.45 : stuk && stuk.id === 'smokingbroek' ? 0.2 : 0;
    return { col, glans, t: tonen(col, glans ? { glans } : undefined) };
  }
  // Eén pijp van voren of van achteren, met zijn helft van de band (geknipt op zijn kant van het midden).
  function pijpEnBand(ctx, m, stuk, s, snit) {
    const o = maatVan(snit, stuk), K = broekKleur(snit, stuk);
    pijpVoor(ctx, m, s, o, K.t, stuk, snit);
    const bb = new Path2D(); bb.rect(s > 0 ? 0 : -400, 0, 400, 800);
    ctx.save(); ctx.clip(bb);
    if (m.kant === 'achter') bandAchter(ctx, m, o, K.t, stuk, snit); else bandVoor(ctx, m, o, K.t, stuk, snit);
    ctx.restore();
  }
  function broekVoor(snit) {
    return function (ctx, m, stuk) { for (const s of [1, -1]) pijpEnBand(ctx, m, stuk, s, snit); };
  }

  // De band, het zitvlak en de achterzakken van achteren.
  function bandAchter(ctx, m, o, t, stuk, snit) {
    const a = rust(m, 'voor'), b = a.b, e = o.e, top = o.top, bh = o.band;
    const B = been(m, 1, 'voor'), Bm = been(m, -1, 'voor');
    const wt = b.taille + e + 1, fijn = m.fijn == null ? 3 : m.fijn;
    const band = glad([[-wt, top, 1], [wt, top, 1], [wt + 0.8, top + bh, 1], [0, top + bh + 0.6], [-wt - 0.8, top + bh, 1]], false, 1);
    vorm(ctx, band, t, { kern: 0.76, rand: 1, lijn: 0.8, boven: 0.25 });
    if (snit === 'jogging') { zachtLijn(ctx, lijnPad([[-wt, top + bh - 0.5], [wt, top + bh - 0.5]]), t.d, 0.6, 1.4, 1); return; }
    const draad = snit === 'jeans' || snit === 'cargo' ? mix(t.l, '#c8a874', stuk && stuk.id === 'donkerjeans' ? 0.25 : 0.55) : t.l;
    for (const xx of [-(wt - 8), 0, wt - 8]) vorm(ctx, glad([[xx - 2, top - 0.6, 1], [xx + 2, top - 0.6, 1], [xx + 2.2, top + bh + 3.2, 1], [xx - 2.2, top + bh + 3.2, 1]], false, 1), t, { kern: 0.8, rand: 0, lijn: 0.6, boven: 0.3 });
    // middennaad over het zitvlak, en bij jeans de V van het pas
    zachtLijn(ctx, lp(B, [[0.6, top + bh], [0.8, 390], [0.6, 412]]), t.d, 0.6, 1.2, 0.6);
    if (snit === 'jeans' || snit === 'cargo') zachtLijn(ctx, lijnPad([[-wt, top + bh + 12], [0, top + bh + 22], [wt, top + bh + 12]]), t.d, 0.45, 1.1, 0.5);
    for (const s of [-1, 1]) {
      const Bs = s > 0 ? B : Bm, x = (v) => v * s;
      // het zitvlak: licht op de bolling, een lachplooi eronder
      zachtVlak(ctx, ellips(...Bs.f([x(30), 372]), 20, 16), t.l, s < 0 ? 0.16 : 0.07, 10);
      zachtLijn(ctx, lp(Bs, [[x(10), 416], [x(26), 420], [x(44), 414]]), t.d, 0.45, 1.6, 1.4);
      if (snit === 'pantalon') { zachtLijn(ctx, lp(Bs, [[x(18), top + bh + 14], [x(38), top + bh + 14]]), t.d, 0.6, 1, 0.4); continue; }
      if (snit === 'jogging' || snit === 'skinny') continue;
      const zk = [[x(15), top + bh + 20], [x(46), top + bh + 17], [x(45), top + bh + 52], [x(31), top + bh + 58], [x(17), top + bh + 53]];
      zachtVlak(ctx, glad(P(Bs, zk.map((q) => [q[0] + s * 0.8, q[1] + 1.6])), false, 1), '#000000', 0.3, 1.6);
      vorm(ctx, glad(P(Bs, zk), false, 1), t, { kern: s > 0 ? 0.6 : 0.85, rand: 0, lijn: 0.7, boven: 0.15 });
      if (fijn > 1.2) { ctx.save(); ctx.setLineDash([1.2, 1]); lijn(ctx, glad(P(Bs, zk.map((q) => [q[0] * 0.95 + s * 0.8, q[1] + (q[1] > top + bh + 40 ? -1.4 : 1.4)])), false, 1), draad, 0.4, 0.55, 'butt'); ctx.restore(); }
    }
  }

  // Het register van PC5: een broek tekent per been (s), de band gaat mee met het been aan zijn kant.
  function broekBeen(snit) {
    return function (ctx, m, stuk, s) {
      if (m.kant === 'zij') return broekZij(snit)(ctx, m, stuk, { been: s > 0 ? 'nabij' : 'ver' });
      pijpEnBand(ctx, m, stuk, s, snit);
    };
  }

  /* ================================================================ van opzij ==== */
  // Hij kijkt naar links: voor = −x. Rust: heup [4, 382], knie [−2, 562], enkel [6, 718].
  function pijpZijPunten(m, o) {
    const L = m.L || Man.LEEFTIJD[1], e = o.e, w = o.wijd || 0, z = o.zoom, top = o.top, bk = L.buik || 0;
    const voor = [
      [-36 - e - bk * 7, top], [-38 - e - bk * 9, 366], [-36 - e - bk * 4, 404], [-33 - e, 450], [-28 - e, 510], [-25 - e, 548], [-26 - e, 566],
      [-21 - e - w * 0.4, 600], [-17 - e * 1.1 - w * 0.5, 660],
    ];
    const achter = [
      [26 + e + w * 0.5, 664], [28 + e + w * 0.4, 622], [25 + e, 594], [21 + e, 568], [24 + e, 532], [30 + e, 478], [37 + e, 432], [43 + e, 404],
      [42 + e, 370], [35 + e, top],
    ];
    let zoom;
    if (o.boord) zoom = [[-16 - e - w, z - o.boord - 14], [-11, z - o.boord], [-9, z - 1], [-8.6, z, 1], [15, z, 1], [15.4, z - 1], [16, z - o.boord], [22 + e + w, z - o.boord - 14]];
    else zoom = [[-13 - e * 1.2 - w * 0.6, z - 14], [-14 - e * 1.2 - w * 0.6, z - 5, 1], [2, z - 1], [21 + e * 1.1 + w * 0.6, z + 5, 1], [21 + e + w * 0.6, z - 10]];
    return voor.concat(zoom, achter);
  }
  function broekZij(snit) {
    return function (ctx, m, stuk, opt) {
      const o = maatVan(snit, stuk);
      const { col, glans } = broekKleur(snit, stuk);
      const id = stuk && stuk.id;
      const fijn = m.fijn == null ? 3 : m.fijn;
      const wie = opt && opt.been;          // 'ver' of 'nabij'; zonder: beide
      // verre been: een stap achter het nabije, donkerder, zonder details
      if (wie !== 'nabij') {
        const Bv = been(m, -1, 'zij');
        const off = Bv.los ? 10 : 0;
        ctx.save(); ctx.translate(off, 0);
        vorm(ctx, pad(Bv, pijpZijPunten(m, o)), tonen(donker(col, 0.35), glans ? { glans } : undefined), { kern: 0.6, rand: 0, lijn: 0.8, onder: 0.3 });
        ctx.restore();
        if (wie === 'ver') return;
      }
      const B = been(m, 1, 'zij'), t = tonen(col, glans ? { glans } : undefined);
      const z = o.zoom, top = o.top, e = o.e;
      vorm(ctx, pad(B, pijpZijPunten(m, o)), t, { kern: 0.68, rand: 2, binnen: (g) => {
        // zijnaad midden langs het been
        const naad = [[4, top + o.band], [6, 420], [3, 500], [1, 562], [3, 640], [4, z]];
        zachtVlak(g, glad(P(B, [[-30, 420], [-14, 420], [-12, 548], [-24, 548]]), false, 1), t.l, glans ? 0.35 : 0.2, 8);
        zachtVlak(g, glad(P(B, [[20, 400], [44, 404], [36, 470], [18, 470]]), false, 1), t.d, 0.25, 10);
        // bilplooi en de plooien achter de knie, waaiervormig naar voren
        zachtLijn(g, lp(B, [[42, 420], [30, 434], [14, 438]]), t.d, 0.4, 1.8, 1.6);
        for (const [dy, l, al] of [[-8, 18, 0.35], [0, 24, 0.45], [9, 16, 0.32]]) {
          zachtLijn(g, lp(B, [[22, 566 + dy], [22 - l * 0.6, 566 + dy - 3], [22 - l, 566 + dy + 4]]), t.d, al, 1.5, 1.3);
          zachtLijn(g, lp(B, [[21, 563 + dy], [21 - l * 0.6, 563 + dy - 3]]), t.l, al * 0.4, 1.1, 1);
        }
        // lies: vanaf de voorkant van de heup naar beneden
        for (const [y0, al] of [[396, 0.4], [408, 0.3]]) zachtLijn(g, lp(B, [[-36, y0], [-22, y0 + 8], [-8, y0 + 10]]), t.d, al, 1.6, 1.4);
        // ophoping op de schoen
        if (o.boord) {
          vlak(g, glad(P(B, [[-11.5, z - o.boord], [16.5, z - o.boord], [15.4, z], [-8.6, z]]), false, 1), t.s, 0.4);
          if (fijn > 1.2) for (let x = -9; x < 16; x += 2.4) lijn(g, lp(B, [[x, z - o.boord + 1], [x, z]]), t.d, 0.45, 0.4);
          for (let i = 0; i < 3; i++) zachtLijn(g, lp(B, [[-16, z - o.boord - 4 - i * 8], [2, z - o.boord - i * 8], [22, z - o.boord - 6 - i * 8]]), t.d, 0.45, 1.5, 1.2);
        } else for (let i = 0; i < (o.ophoping || 0); i++) {
          const y = z - 9 - i * 11, d = i % 2 ? 6 : 0;
          zachtLijn(g, lp(B, [[-14 + d, y - 3], [-2 + d, y + 2.5], [10 + d, y + 1]]), t.d, 0.42 - i * 0.1, 1.8, 1.6);
          zachtLijn(g, lp(B, [[-13 + d, y - 6], [-2 + d, y - 0.6]]), t.l, 0.2, 1.4, 1.4);
        }
        if (snit === 'jogging') {
          if (id === 'trackbroek') {
            const sk = stuk && stuk.c2 ? stofKleur({ c: stuk.c2 }, '#d8d4cb') : mix('#d8d4cb', t.b, 0.15);
            zachtLijn(g, lp(B, naad.slice(0, 5).concat([[4, z - o.boord - 2]])), sk, 0.95, 4, 0.4);
          } else zachtLijn(g, lp(B, naad.slice(0, 5)), t.d, 0.4, 1, 0.6);
          if (id === 'velbroek') zachtVlak(g, glad(P(B, [[-30, 440], [-16, 440], [-16, 540], [-26, 540]]), false, 1), mix(t.l, '#ffffff', 0.25), 0.45, 8);
          return;
        }
        zachtLijn(g, lp(B, naad), t.d, 0.45, 1.1, 0.6);
        if ((snit === 'jeans' || snit === 'cargo') && fijn > 1.2) {
          g.save(); g.setLineDash([1.3, 1.1]); lijn(g, lp(B, naad.map((q) => [q[0] - 1.6, q[1]])), mix(t.l, '#c8a874', id === 'donkerjeans' ? 0.25 : 0.5), 0.4, 0.45, 'butt'); g.restore();
        }
        if (snit === 'jeans' || snit === 'cargo' || snit === 'skinny') {
          // achterzak op het zitvlak met stiksel, voorzakopening
          const az = [[22, top + o.band + 6], [40 + e, top + o.band + 8], [42 + e, 404], [30, 410]];
          zachtLijn(g, lp(B, az), t.d, 0.55, 1.2, 0.6);
          if (fijn > 1.4 && snit !== 'skinny') { g.save(); g.setLineDash([1.2, 1]); lijn(g, lp(B, az.map((q) => [q[0] - 1.4, q[1] - 1.2])), mix(t.l, '#c8a874', 0.45), 0.4, 0.45, 'butt'); g.restore(); }
          zachtLijn(g, lp(B, [[-30, top + o.band + 2], [-22, top + o.band + 18], [-10, top + o.band + 26]]), t.d, 0.6, 1.2, 0.6);
        }
        if (snit === 'cargo') {
          const zk = [[-14, 470], [12, 470], [12, 524], [-13, 526]];
          zachtVlak(g, glad(P(B, zk.map((q) => [q[0] + 1.4, q[1] + 2])), false, 1), '#000', 0.35, 2.4);
          vorm(g, glad(P(B, zk), false, 1), t, { kern: 0.7, rand: 0, lijn: 0.7 });
          vorm(g, glad(P(B, [[-15, 466], [13, 466], [13, 478], [-15, 479]]), false, 1), t, { kern: 0.8, rand: 0, lijn: 0.7, boven: 0.3 });
          if (id === 'werkbroek') vorm(g, glad(P(B, [[-28 - e, 540], [-8, 540], [-8, 590], [-24 - e, 592]]), false, 1), tonen(donker(t.b, 0.12)), { kern: 0.7, rand: 0, lijn: 0.6 });
        }
        if (snit === 'pantalon') {
          // de vouw ligt op de voorkant van het been: een lichte lijn net binnen de rand
          if (o.vouw) zachtLijn(g, lp(B, [[-30 - e, 420], [-24 - e, 520], [-22 - e, 566], [-14 - e, 720]]), t.l, 0.45, 1, 0.6);
          zachtLijn(g, lp(B, [[-32, top + o.band + 2], [-20, top + o.band + 30]]), t.d, 0.55, 1, 0.5);
          if (id === 'smokingbroek') zachtLijn(g, lp(B, naad), mix(t.b, '#8a8f98', 0.4), 0.85, 3, 0.4);
          if (stuk && stuk.pat === 'krijtstreep' && fijn > 0.8) for (let i = -3; i <= 3; i++) lijn(g, lp(B, [[4 + i * 8, top], [6 + i * 7.5, 470], [1 + i * 6, 562], [4 + i * 5, z]]), mix(t.b, '#cfd2d4', 0.45), 0.35, 0.5);
          if (id === 'witlinnen') { const r = Man.k.rng(5); for (let i = 0; i < 8; i++) { const yy = 440 + r() * 260, xx = -20 + r() * 36; zachtLijn(g, lp(B, [[xx, yy], [xx + 10, yy + (r() - 0.5) * 6]]), t.d, 0.3, 1.2, 1.2); } }
        }
        if (snit === 'skinny' && isLeer(stuk)) {
          zachtLijn(g, lp(B, [[-26, 420], [-22, 500], [-20, 550]]), mix(t.l, '#ffffff', 0.35), 0.55, 2.6, 1.6);
          zachtLijn(g, lp(B, [[-18, 590], [-13, 690]]), mix(t.l, '#ffffff', 0.25), 0.45, 2, 1.4);
        }
        if (snit === 'jeans' && id !== 'donkerjeans') zachtVlak(g, glad(P(B, [[-30, 440], [-14, 440], [-14, 550], [-26, 550]]), false, 1), mix(t.l, '#d8e0ea', 0.3), 0.2, 10);
      } });
      // band met lussen
      const band = glad(P(B, [[-36 - e - (m.L ? m.L.buik : 0) * 7, top], [35 + e, top], [35.5 + e, top + o.band], [-37 - e - (m.L ? m.L.buik : 0) * 8, top + o.band]]), false, 1);
      vorm(ctx, band, t, { kern: 0.7, rand: 1, lijn: 0.8, boven: 0.25 });
      if (snit !== 'jogging') for (const xx of [-18, 8, 30]) vorm(ctx, glad([[xx - 2, top - 0.6, 1], [xx + 2, top - 0.6, 1], [xx + 2, top + o.band + 3, 1], [xx - 2, top + o.band + 3, 1]], false, 1), t, { kern: 0.8, rand: 0, lijn: 0.6 });
      else zachtLijn(ctx, lijnPad([[-36, top + o.band], [34, top + o.band]]), t.d, 0.5, 1.4, 1);
    };
  }

  /* ================================================================ riem ==== */
  // De riem zit in de band van de broek (y van de band uit de broek die hij draagt, anders die van een jeans).
  const RIEM = {
    riem: { h: 7, gesp: 'klein', metaal: '#a7aaae' },
    canvasriem: { h: 7.5, gesp: 'klem', metaal: '#55585c', stof: true },
    gespriem: { h: 8, gesp: 'groot', metaal: '#c0c4c8' },
    goudgesp: { h: 8, gesp: 'groot', metaal: '#c9a54a' },
    kalfsriem: { h: 5.6, gesp: 'smal', metaal: '#b9b2a2' },
    slangriem: { h: 7.5, gesp: 'klein', metaal: '#c9a54a', slang: true },
  };
  function riemBand(m) {
    const br = m.heeft ? m.heeft('broek') : (m.stukken || {}).broek;
    return maatVan((br && br.snit) || 'jeans', br);
  }
  function metaalTonen(h) { return { b: h, l: mix(h, '#ffffff', 0.55), s: donker(h, 0.35), d: donker(h, 0.6), k: donker(h, 0.65), r: mix(h, '#a9c2dc', 0.3) }; }
  function gesp(ctx, x, y, h, soort, kl, fijn) {
    const M = metaalTonen(kl);
    if (soort === 'klem') {
      const p = glad([[x - 7, y - h / 2 - 1, 1], [x + 7, y - h / 2 - 1, 1], [x + 7, y + h / 2 + 1, 1], [x - 7, y + h / 2 + 1, 1]], false, 1);
      vorm(ctx, p, M, { kern: 0.7, rand: 0, lijn: 0.7, boven: 0.3 });
      zachtLijn(ctx, lijnPad([[x - 1, y - h / 2], [x - 1, y + h / 2]]), M.d, 0.7, 0.8, 0.3);
      return;
    }
    const bw = soort === 'groot' ? 11 : soort === 'smal' ? 4.6 : 6, bh = soort === 'groot' ? h + 6 : h + 2.4;
    const p = glad([[x - bw, y - bh / 2, 1], [x + bw, y - bh / 2, 1], [x + bw, y + bh / 2, 1], [x - bw, y + bh / 2, 1]], false, 1);
    if (soort === 'groot') {
      // een plaat met een rand, het licht vangt in één punt
      vorm(ctx, p, M, { kern: 0.72, rand: 0, lijn: 0.8, boven: 0.35, binnen: (g) => {
        zachtLijn(g, glad([[x - bw + 1.6, y - bh / 2 + 1.6, 1], [x + bw - 1.6, y - bh / 2 + 1.6, 1], [x + bw - 1.6, y + bh / 2 - 1.6, 1], [x - bw + 1.6, y + bh / 2 - 1.6, 1]], false, 1), M.d, 0.5, 0.7, 0.3);
        zachtVlak(g, ellips(x - bw * 0.4, y - bh * 0.2, 2.4, 1.6), '#ffffff', 0.85, 1);
      } });
      return;
    }
    // frame met een pin: het leer loopt erdoor
    const binnen = glad([[x - bw + 1.4, y - bh / 2 + 1.4, 1], [x + bw - 1.4, y - bh / 2 + 1.4, 1], [x + bw - 1.4, y + bh / 2 - 1.4, 1], [x - bw + 1.4, y + bh / 2 - 1.4, 1]], false, 1);
    const rand = new Path2D(); rand.addPath(p); rand.addPath(binnen); rand.bb = p.bb;
    ctx.save(); ctx.clip(rand, 'evenodd'); vorm(ctx, p, M, { kern: 0.7, rand: 0, lijn: 0, boven: 0.35 }); ctx.restore();
    omtrek(ctx, p, M.k, 0.7, 0.7);
    lijn(ctx, lijnPad([[x - bw + 1.4, y], [x + bw * 0.3, y]]), M.b, 0.9, 0.95);
    if (fijn > 1) vlak(ctx, ellips(x - bw * 0.5, y - bh * 0.32, 1.1, 0.7), '#ffffff', 0.8);
  }
  // Een riem zie je alleen als het hemd ingestopt is (of er geen bovenstuk is); over een los shirt of een hoodie valt hij weg.
  const LOS_HEMD = ['katoenhemd', 'zijde', 'designer'];
  function riemZichtbaar(m) {
    const h = m.heeft ? m.heeft('bovenlijf') : null;
    if (!h) return true;
    return h.snit === 'overhemd' && !LOS_HEMD.includes(h.id);
  }
  // De bovenkant van de broek die hij draagt (y in rust), voor een ingestopt hemd en de riem.
  function bandTop(m) { return riemBand(m).top; }
  function riemVoor(ctx, m, stuk) {
    if (!riemZichtbaar(m)) return;
    const R0 = RIEM[stuk && stuk.id] || RIEM.riem, o = riemBand(m), a = rust(m, 'voor'), b = a.b;
    const fijn = m.fijn == null ? 3 : m.fijn;
    const y = o.top + o.band / 2 + 0.4, h = R0.h, wt = b.taille + o.e + 1.6;
    const col = stuk && stuk.c ? stofKleur(stuk, '#1c1c1f', { verzadig: 0.8 }) : '#1c1c1f';
    const t = tonen(R0.stof ? col : col, R0.stof ? undefined : { glans: 1 });
    const band = glad([[-wt, y - h / 2, 1], [wt, y - h / 2, 1], [wt + 0.6, y + h / 2, 1], [0, y + h / 2 + 0.4], [-wt - 0.6, y + h / 2, 1]], false, 1);
    vorm(ctx, band, t, { kern: 0.76, rand: 1, lijn: 0.8, boven: 0.3, onder: 0.3, binnen: (g) => {
      if (R0.stof && fijn > 1.2) for (let x = -wt; x < wt; x += 1.8) lijn(g, lijnPad([[x, y - h / 2], [x + 1, y + h / 2]]), t.d, 0.3, 0.35);
      else if (fijn > 1.2) { g.save(); g.setLineDash([1.2, 1]); lijn(g, lijnPad([[-wt, y - h / 2 + 1.2], [wt, y - h / 2 + 1.2]]), t.l, 0.35, 0.5, 'butt'); lijn(g, lijnPad([[-wt, y + h / 2 - 1.2], [wt, y + h / 2 - 1.2]]), t.l, 0.35, 0.4, 'butt'); g.restore(); }
      if (R0.slang) {
        const r = Man.k.rng(9);
        for (let x = -wt; x < wt; x += 3.2) for (let k = 0; k < 2; k++) {
          const yy = y - h / 4 + k * h / 2 + (x % 6.4 ? 0 : 0.8);
          zachtVlak(g, ellips(x + k * 1.6, yy, 1.5, 1.3), r() < 0.5 ? t.l : t.d, 0.35, 0.4);
        }
      }
      if (!R0.stof) zachtLijn(g, lijnPad([[-wt + 4, y - h / 2 + 1.6], [-8, y - h / 2 + 1.4]]), mix(t.l, '#ffffff', 0.3), 0.5, 1, 0.6);
    } });
    if (m.kant === 'achter') {
      const br0 = m.heeft ? m.heeft('broek') : null;
      const lt = tonen(stofKleur(br0 || {}, '#2f3a50'));
      for (const xx of [-(wt - 8), 0, wt - 8]) vorm(ctx, glad([[xx - 2, y - h / 2 - 1, 1], [xx + 2, y - h / 2 - 1, 1], [xx + 2.2, y + h / 2 + 1, 1], [xx - 2.2, y + h / 2 + 1, 1]], false, 1), lt, { kern: 0.8, rand: 0, lijn: 0.6 });
      return;
    }
    // het uiteinde van de riem steekt door de eerste lus, de gesp in het midden
    if (R0.gesp !== 'klem' && R0.gesp !== 'groot') {
      const tip = glad([[8, y - h / 2 + 0.4, 1], [24, y - h / 2 + 0.4], [27, y], [24, y + h / 2 - 0.4], [8, y + h / 2 - 0.4, 1]], false, 1);
      vorm(ctx, tip, t, { kern: 0.7, rand: 0, lijn: 0.7, boven: 0.3 });
      for (const xx of [14, 19]) vlak(ctx, ellips(xx, y, 0.9, 0.9), '#000000', 0.6);
    }
    gesp(ctx, 1.5, y, h, R0.gesp, R0.metaal, fijn);
    // de lussen van de broek liggen over de riem
    const br = m.heeft ? m.heeft('broek') : null;
    const bc = br && br.c;
    if (bc) {
      const lt = tonen(stofKleur({ c: bc }, '#2f3a50'));
      for (const xx of [-(wt - 10.6), wt - 10.6]) vorm(ctx, glad([[xx - 2, y - h / 2 - 1, 1], [xx + 2, y - h / 2 - 1, 1], [xx + 2.2, y + h / 2 + 1, 1], [xx - 2.2, y + h / 2 + 1, 1]], false, 1), lt, { kern: 0.8, rand: 0, lijn: 0.6 });
    }
  }
  function riemZij(ctx, m, stuk) {
    if (!riemZichtbaar(m)) return;
    const R0 = RIEM[stuk && stuk.id] || RIEM.riem, o = riemBand(m), L = m.L || Man.LEEFTIJD[1];
    const y = o.top + o.band / 2 + 0.4, h = R0.h, e = o.e;
    const col = stuk && stuk.c ? stofKleur(stuk, '#1c1c1f', { verzadig: 0.8 }) : '#1c1c1f';
    const t = tonen(col, R0.stof ? undefined : { glans: 1 });
    const vx = -37.6 - e - (L.buik || 0) * 7.5;
    const band = glad([[vx, y - h / 2, 1], [36 + e, y - h / 2, 1], [36.5 + e, y + h / 2, 1], [vx - 0.5, y + h / 2, 1]], false, 1);
    vorm(ctx, band, t, { kern: 0.7, rand: 1.2, lijn: 0.8, boven: 0.3, binnen: (g) => {
      if (R0.slang) for (let x = vx; x < 36; x += 3.2) zachtVlak(g, ellips(x, y + ((x | 0) % 2) * 1.5 - 0.7, 1.5, 1.3), t.l, 0.3, 0.4);
    } });
    // de gesp van opzij: een smalle rand op de voorkant
    const M = metaalTonen(R0.metaal);
    const gb = R0.gesp === 'groot' ? 4 : 2.2, gh = R0.gesp === 'groot' ? h + 6 : h + 2;
    vorm(ctx, glad([[vx - 1.6, y - gh / 2, 1], [vx + gb, y - gh / 2, 1], [vx + gb, y + gh / 2, 1], [vx - 1.6, y + gh / 2, 1]], false, 1), M, { kern: 0.6, rand: 0, lijn: 0.7, boven: 0.4 });
    for (const xx of [-16, 10]) vorm(ctx, glad([[xx - 2, y - h / 2 - 1, 1], [xx + 2, y - h / 2 - 1, 1], [xx + 2, y + h / 2 + 1, 1], [xx - 2, y + h / 2 + 1, 1]], false, 1), tonen(donker(col, 0.1)), { kern: 0.8, rand: 0, lijn: 0.6 });
  }

  /* ================================================================ registreren ==== */
  function meld(naam, def) {
    if (typeof Man.snit === 'function') Man.snit(naam, def);
    else (Man.wachtrij = Man.wachtrij || []).push([naam, def]);
  }
  const niets = () => {};
  for (const snit of ['jeans', 'jogging', 'cargo', 'pantalon', 'skinny']) meld(snit, { plek: 'broek', been: broekBeen(snit), voor: niets, zij: niets, achter: niets, geenInval: false });
  meld('riem', { plek: 'riem', laag: 32, voor: riemVoor, zij: riemZij, achter: riemVoor });

  Man.onder = Object.assign(Man.onder || {}, {
    been, rust, kies, P, pad, lp, stofKleur, kleurId, hexVan, isLeer, maatVan, MAAT, meld, metaalTonen,
    broekVoor, broekZij, broekBeen, broekKleur, bandTop, riemZichtbaar, riemVoor, riemZij, BROEKSNIT: ['jeans', 'jogging', 'cargo', 'pantalon', 'skinny'],
  });
  void rgba; void licht;
}(typeof globalThis !== 'undefined' ? globalThis : this));
