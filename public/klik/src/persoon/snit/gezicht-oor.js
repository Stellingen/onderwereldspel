/* Persoon: snitfamilie gezicht en oor (M3-K deel B; ontwerp 06 v2 §2.1, §3.3, §3.4; docs/revamp/bouw/STIJL.md §1).
 *
 * Gezicht: leesbril, hoornen bril, pilotenbril, clubbril, grote kattenoogbril, sportbril, schietbril, veiligheidsbril,
 * mondkapje, nekwarmer en grill. Oor: ringetjes, creolen, oordopjes, parelhangers en knopjes. Alles hangt aan het hoofd
 * (hulpB.verrijk: H, B en de gezichtsmaten G); op 96 px blijven brillen een donkere band en ringen een lichtpunt.
 * Laag `bril` boven het gezicht, `masker` voor mondkap en nekwarmer, `grill` net boven de mond, `oor` net boven de oren.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const HB = NODE ? require('./hoed.js').hulpB : (wortel.OW.Persoon.snitB || {}).hulp;
  if (!HB) throw new Error('snit/gezicht-oor: laad eerst snit/hoed.js');
  const Snit = NODE ? require('./register.js') : wortel.OW.Persoon.Snit;
  const { vorm, vlak, lijn, stiksel, tonen, tonenMetaal, tonenLeer, tonenGlas, tonenStof, kleurHex, isMetaal, glans, metaalIn, verrijk, HP, hgl, hel, mix, glad, ellips, pad, lerp, F, S } = HB;

  const SNITTEN = ['bril', 'zonnebril', 'zonnebril-groot', 'sportbril', 'veiligheidsbril', 'mondkap', 'nekwarmer', 'grill',
    'oorring', 'oordop', 'oorhanger', 'oorknop'];
  // Montuur per stuk: glasvorm, dikte, glas (helder, donker, getint), materiaal.
  const BRIL = {
    leesbril: { vorm: 'recht', rx: 5.2, ry: 3.3, dik: 0.55, glas: 'helder' },
    hoornbril: { vorm: 'recht', rx: 5.6, ry: 4, dik: 1.5, glas: 'helder', acetaat: true },
    piloot: { vorm: 'druppel', rx: 6, ry: 5, dik: 0.55, glas: 'donker', brug2: true },
    clubbril: { vorm: 'rond', rx: 4.8, ry: 4.6, dik: 1.2, glas: 'getint', acetaat: true },
    katoog: { vorm: 'kat', rx: 6.6, ry: 4.8, dik: 1.6, glas: 'donker', acetaat: true },
  };

  function teken(V, R, stuk, c) {
    const A = verrijk(V, R, c);
    const f = TEKEN[stuk.snit];
    if (!f) return { melding: 'onbekende snit ' + stuk.snit };
    f(V, A, stuk);
    return { verbergt: [] };
  }
  const lijnB = (A, w) => (A.lodG === 0 ? { px: Math.max(1.1, w) } : null);
  const TEKEN = {};

  /* ---------------------------------------------------------------- brillen ---- */
  function glasPad(A, cx, cy, b, sg) {
    const { rx, ry } = b;
    if (b.vorm === 'rond') return hel(A, cx, cy, rx, ry);
    const s = sg;   // buitenkant van het glas ligt aan kant s
    if (b.vorm === 'druppel') return hgl(A, [[cx - s * rx * 0.85, cy - ry * 0.85], [cx + s * rx * 0.9, cy - ry * 0.75], [cx + s * rx, cy + ry * 0.1], [cx + s * rx * 0.5, cy + ry * 0.95], [cx - s * rx * 0.25, cy + ry * 0.9], [cx - s * rx * 0.95, cy + ry * 0.1]], true, 0.9);
    if (b.vorm === 'kat') return hgl(A, [[cx - s * rx * 0.9, cy - ry * 0.55], [cx + s * rx * 0.6, cy - ry * 0.9], [cx + s * rx * 1.15, cy - ry * 1.2, 1], [cx + s * rx * 0.95, cy + ry * 0.2], [cx + s * rx * 0.4, cy + ry * 0.9], [cx - s * rx * 0.5, cy + ry * 0.8], [cx - s * rx, cy + ry * 0.1]], true, 0.85);
    return hgl(A, [[cx - rx, cy - ry, 1], [cx + rx, cy - ry, 1], [cx + rx - 0.3, cy + ry * 0.55], [cx + rx * 0.4, cy + ry], [cx - rx * 0.6, cy + ry], [cx - rx, cy + ry * 0.4]], true, 0.7);
  }
  function brilKleuren(stuk, b) {
    const hex = kleurHex(stuk.c, '#1c1c1f');
    const metaal = stuk.mat === 'metaal' || isMetaal(stuk.c);
    const M = metaal ? tonenMetaal(hex) : tonenLeer(hex);
    const glas = b.glas === 'donker' ? tonenGlas(metaal ? '#3a3020' : '#1c2436') : b.glas === 'getint' ? tonenGlas(mix(hex, '#5a4a6a', 0.5)) : null;
    return { M, glas, metaal, doorzichtig: stuk.mat === 'doorzichtig', schild: stuk.pat === 'schildpad' };
  }
  TEKEN.bril = function (V, A, stuk) {
    const b = Object.assign({}, BRIL[stuk.id] || BRIL.leesbril);
    const G = A.G, k = brilKleuren(stuk, b), lg = A.lodG;
    if (A.kant === 'achter') { brilAchter(V, A, k, b); return; }
    if (A.kant === 'zij') { brilZij(V, A, k, b); return; }
    const cy = G.oy + 0.4 + (b.vorm === 'druppel' ? 0.8 : 0);
    let rand = '', glazen = '';
    for (const sg of [-1, 1]) {
      const cx = G.ex + sg * G.oa;
      const g = glasPad(A, cx, cy, b, sg);
      glazen += g; rand += g;
      rand += pad(A.H).M(cx + sg * b.rx, cy - b.ry * 0.55).L(sg * (A.B + 0.4), cy - b.ry * 0.5).d;     // poot naar het oor
    }
    const brug = pad(A.H).M(G.ex - G.oa + b.rx * 0.95, cy - b.ry * 0.3).Q(G.nx, cy - b.ry * 0.9 - 0.6, G.ex + G.oa - b.rx * 0.95, cy - b.ry * 0.3).d;
    rand += brug;
    if (b.brug2) rand += pad(A.H).M(G.ex - G.oa + b.rx * 0.6, cy - b.ry * 0.85).L(G.ex + G.oa - b.rx * 0.6, cy - b.ry * 0.85).d;
    // glas: helder krijgt een lichte weerkaatsing, donker een diep vlak met spiegeling
    if (k.glas) {
      vorm(V, 'bril', glazen, k.glas, { sx: 0.8, sy: 0.6, hx: 0.5, hy: 0.4, rw: 0.6, lw: 0, in: [
        F(hgl(A, [[G.ex - G.oa - b.rx, cy - b.ry], [G.ex + G.oa + b.rx, cy - b.ry], [G.ex + G.oa + b.rx, cy - b.ry * 0.1], [G.ex - G.oa - b.rx, cy + b.ry * 0.25]], true), k.glas.h, 0.55),
        lg > 0 ? S(pad(A.H).M(G.ex - G.oa - b.rx * 0.5, cy + b.ry * 0.3).L(G.ex - G.oa - b.rx * 0.05, cy - b.ry * 0.5).M(G.ex + G.oa - b.rx * 0.5, cy + b.ry * 0.3).L(G.ex + G.oa - b.rx * 0.05, cy - b.ry * 0.5).d, k.glas.glim, 0.7, 0.75) : null] });
    } else {
      vlak(V, 'bril', glazen, '#d6e6f0', k.doorzichtig ? 0.14 : 0.1);
      if (lg > 0) lijn(V, 'bril', pad(A.H).M(G.ex - G.oa - b.rx * 0.55, cy + b.ry * 0.2).L(G.ex - G.oa - b.rx * 0.1, cy - b.ry * 0.55).M(G.ex + G.oa - b.rx * 0.55, cy + b.ry * 0.2).L(G.ex + G.oa - b.rx * 0.1, cy - b.ry * 0.55).d, '#ffffff', 0.55, 0.5);
    }
    const kl = k.doorzichtig ? '#b9bbbe' : k.M.b, w = b.dik;
    lijn(V, 'bril', rand, k.metaal ? k.M.d : k.M.l, w + 0.5, k.doorzichtig ? 0.5 : 1, lijnB(A, 1.4));
    lijn(V, 'bril', rand, kl, w, k.doorzichtig ? 0.55 : 1, lijnB(A, 1.1));
    if (lg > 0) lijn(V, 'bril', HB.ID ? rand : rand, k.metaal ? k.M.glim : mix(kl, '#ffffff', 0.5), Math.max(0.25, w * 0.3), 0.55);
    if (k.schild && lg > 0) {   // schildpad: vlekken in het montuur
      let d = '';
      for (const sg of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; d += hel(A, G.ex + sg * G.oa + Math.cos(a) * b.rx, cy + Math.sin(a) * b.ry, 0.6, 0.45); }
      vlak(V, 'bril', d, '#3a2010', 0.8);
    }
    if (k.metaal && lg > 0) for (const sg of [-1, 1]) vlak(V, 'bril', hel(A, G.ex + sg * (G.oa - b.rx * 0.55), cy + b.ry * 0.5, 0.6, 0.6), '#e9e6de', 0.9);   // neuspadjes
  };
  TEKEN.zonnebril = TEKEN.bril;
  TEKEN['zonnebril-groot'] = TEKEN.bril;
  function brilZij(V, A, k, b) {
    const G = A.G, B = A.B, cy = G.oy + 0.4, x0 = B - 2.2;
    const glas = hgl(A, [[x0 - 0.6, cy - b.ry], [x0 + 1.4, cy - b.ry * 0.9], [x0 + 1.6, cy + b.ry * 0.8], [x0 - 0.4, cy + b.ry * 0.9]], true, 0.8);
    if (k.glas) vorm(V, 'bril', glas, k.glas, { sx: 0.3, sy: 0.3, hx: 0, hy: 0, rw: 0, lw: 0.9 });
    else vlak(V, 'bril', glas, '#d6e6f0', 0.25);
    const poot = pad(A.H).M(x0 + 0.6, cy - b.ry * 0.7).L(-1, cy - b.ry * 0.5 - 0.6).Q(-3.4, cy - 1, -4, cy + 3.4).d;
    lijn(V, 'bril', poot, k.metaal ? k.M.d : k.M.l, b.dik + 0.5, 1, lijnB(A, 1.3));
    lijn(V, 'bril', poot, k.M.b, b.dik, 1, lijnB(A, 1));
    lijn(V, 'bril', hgl(A, [[x0 - 0.6, cy - b.ry], [x0 + 1.4, cy - b.ry * 0.9], [x0 + 1.6, cy + b.ry * 0.8], [x0 - 0.4, cy + b.ry * 0.9], [x0 - 0.6, cy - b.ry]], false, 0.8), k.M.b, b.dik * 0.9, 1);
    if (A.lodG > 0) lijn(V, 'bril', pad(A.H).M(x0 + 0.4, cy - b.ry * 0.78).L(-0.6, cy - b.ry * 0.56 - 0.6).d, k.metaal ? k.M.glim : mix(k.M.b, '#ffffff', 0.5), Math.max(0.25, b.dik * 0.3), 0.55);
  }
  function brilAchter(V, A, k, b) {   // de poten komen achter het oor uit
    if (A.lodG === 0) return;
    const G = A.G;
    for (const sg of [-1, 1]) lijn(V, 'oor', pad(A.H).M(sg * (A.B + 0.6), G.oy - 1.4).Q(sg * (A.B + 1.6), G.oy, sg * (A.B + 0.8), G.oy + 3.2).d, k.M.b, b.dik, 1);
  }

  // Sportbril en schietbril: één gebogen schild om het gezicht; veiligheidsbril helder met zijkapjes.
  TEKEN.sportbril = function (V, A, stuk) {
    const G = A.G, B = A.B, lg = A.lodG, tac = stuk.id === 'tacbril';
    const hex = kleurHex(stuk.c, '#1c1c1f'), M = tonenLeer(hex);
    const glas = tonenGlas(tac ? '#3a3a24' : naarHelder(hex) ? '#2a3a5a' : '#3a2440');
    const cy = G.oy + 0.2;
    if (A.kant === 'achter') { brilAchter(V, A, { M }, { dik: 1.2 }); if (lg > 0) lijn(V, 'masker', pad(A.H).M(-B - 0.4, cy).Q(0, cy + 2.6, B + 0.4, cy).d, M.l, 1.4, 1); return; }
    if (A.kant === 'zij') {
      const sch = hgl(A, [[B - 5, cy - 4.4], [B + 0.6, cy - 4], [B + 1.8, cy - 1], [B + 1, cy + 3.6], [B - 5, cy + 3]], true, 0.8);
      vorm(V, 'bril', sch, glas, { sx: 0.6, sy: 0.6, hx: 0.3, hy: 0.3, rw: 0.8, lw: 1, lc: M.l, in: [S(hgl(A, [[B - 4, cy - 3], [B + 0.6, cy - 2.6]], false), glas.glim, 0.7, 0.8)] });
      lijn(V, 'bril', pad(A.H).M(B - 5, cy - 3).L(-1, cy - 2.6).Q(-3.6, cy - 1.6, -4, cy + 2.6).d, M.b, 1.6, 1, lijnB(A, 1.2));
      return;
    }
    const w = B + 0.8;
    const sch = hgl(A, [[-w, cy - 3.2], [-G.oa, cy - 4.8], [0, cy - 4.2], [G.oa, cy - 4.8], [w, cy - 3.2], [w - 0.4, cy + 1.6], [G.oa + 2, cy + 4.2], [2, cy + 3.8], [0, cy + 2], [-2, cy + 3.8], [-G.oa - 2, cy + 4.2], [-w + 0.4, cy + 1.6]], true, 0.85);
    const inn = [F(hgl(A, [[-w, cy - 3.2], [w, cy - 3.2], [w, cy - 0.4], [-w, cy + 0.6]], true), glas.h, 0.55)];
    if (lg > 0) inn.push(S(hgl(A, [[-G.oa - 4, cy + 2], [-G.oa - 1, cy - 3.4]], false), glas.glim, 0.8, 0.8), S(hgl(A, [[G.oa + 1, cy + 2.6], [G.oa + 3.4, cy - 1]], false), glas.r, 0.6, 0.6));
    if (!tac && lg > 0) inn.push(F(hgl(A, [[-w + 1, cy - 1], [w - 1, cy - 2.2], [w - 1, cy], [-w + 1, cy + 1.2]], true), mix('#d9792b', '#a3262a', 0.4), 0.18));   // spiegelende coating
    vorm(V, 'bril', sch, glas, { sx: 1, sy: 0.8, hx: 0.4, hy: 0.3, rw: 1, lw: 1.1, lc: M.l, in: inn });
    // bovenrand van het montuur
    vorm(V, 'bril', hgl(A, [[-w - 0.4, cy - 3.6], [-G.oa, cy - 5.6], [0, cy - 5], [G.oa, cy - 5.6], [w + 0.4, cy - 3.6], [w, cy - 2.6], [G.oa, cy - 4.4], [0, cy - 3.8], [-G.oa, cy - 4.4], [-w, cy - 2.6]], true, 0.8), M,
      { sx: 0.3, sy: 0.4, hx: 0.3, hy: 0.2, rw: 0.4, lw: 0.9, in: [lg > 0 ? S(hgl(A, [[-G.oa - 3, cy - 5], [-1, cy - 4.8]], false), M.glim, 0.5, 0.8) : null] });
    if (tac && lg > 0) for (const sg of [-1, 1]) vorm(V, 'bril', hgl(A, [[sg * w, cy - 3], [sg * (w + 1.2), cy - 2.6], [sg * (w + 1.2), cy + 1], [sg * w, cy + 1.4]], true), M, { sx: 0.3, sy: 0.3, lw: 0.8 });
  };
  const naarHelder = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16 & 255) + (n >> 8 & 255) + (n & 255)) > 500; };
  TEKEN.veiligheidsbril = function (V, A, stuk) {
    const G = A.G, B = A.B, lg = A.lodG, cy = G.oy + 0.4;
    const M = tonenLeer(kleurHex(stuk.c, '#b9bbbe'));
    if (A.kant === 'achter') { if (lg > 0) lijn(V, 'masker', pad(A.H).M(-B - 0.6, cy - 1).Q(0, cy + 1.6, B + 0.6, cy - 1).d, '#2a2a2e', 1.6, 1); return; }
    if (A.kant === 'zij') {
      vlak(V, 'bril', hgl(A, [[B - 7, cy - 4.6], [B + 1.4, cy - 4.6], [B + 2, cy + 3.8], [B - 7, cy + 3.6]], true, 0.8), '#dfeaf2', 0.28);
      lijn(V, 'bril', hgl(A, [[B - 7, cy - 4.6], [B + 1.4, cy - 4.6], [B + 2, cy + 3.8], [B - 7, cy + 3.6], [B - 7, cy - 4.6]], false, 0.8), M.b, 1, 1, lijnB(A, 1));
      lijn(V, 'bril', pad(A.H).M(B - 7, cy - 3).L(-1.6, cy - 2.4).d, M.b, 1.4, 1, lijnB(A, 1));
      return;
    }
    const w = B + 1.2;
    const sch = hgl(A, [[-w, cy - 4], [0, cy - 5.4], [w, cy - 4], [w - 0.2, cy + 2.6], [G.oa, cy + 4.6], [1.6, cy + 4], [0, cy + 2.2], [-1.6, cy + 4], [-G.oa, cy + 4.6], [-w + 0.2, cy + 2.6]], true, 0.85);
    vlak(V, 'bril', sch, '#dfeaf2', 0.22);
    if (lg > 0) lijn(V, 'bril', hgl(A, [[-G.oa - 3.6, cy + 2.6], [-G.oa - 0.6, cy - 3]], false), '#ffffff', 0.9, 0.7);
    lijn(V, 'bril', sch, mix(M.b, '#ffffff', 0.2), 0.7, 0.85, lijnB(A, 1));
    vorm(V, 'bril', hgl(A, [[-w - 0.4, cy - 4.4], [0, cy - 6], [w + 0.4, cy - 4.4], [w, cy - 3.2], [0, cy - 4.6], [-w, cy - 3.2]], true, 0.8), M, { sx: 0.3, sy: 0.4, hx: 0.3, hy: 0.2, rw: 0.4, lw: 0.9 });
    for (const sg of [-1, 1]) vlak(V, 'bril', hgl(A, [[sg * w, cy - 3.6], [sg * (w + 1.4), cy - 3], [sg * (w + 1.2), cy + 2.2], [sg * w, cy + 2.4]], true), M.b, 0.7);
  };

  /* ---------------------------------------------------------------- maskers ---- */
  // Mondkapje: plooien, neusbeugel, lusjes om de oren.
  TEKEN.mondkap = function (V, A, stuk) {
    const G = A.G, B = A.B, lg = A.lodG, T = tonenStof(kleurHex(stuk.c, '#1c1c1f'));
    const y0 = G.ny - 4.4, y1 = G.kinY + 1.2;
    if (A.kant === 'achter') { if (lg > 0) for (const sg of [-1, 1]) lijn(V, 'oor', pad(A.H).M(sg * (B + 0.8), G.ny - 4).Q(sg * (B + 3.4), G.ny + 2, sg * (B + 0.6), G.ny + 5).d, T.b, 0.8, 1); return; }
    if (A.kant === 'zij') {
      const d = hgl(A, [[B * 0.3, y0 + 1], [B + 1.6, y0 - 0.4], [B + 4.6, G.ny], [B + 3.4, G.my + 2], [B + 0.6, y1], [B * 0.25, y1 - 2]], true, 0.85);
      vorm(V, 'masker', d, T, { sx: 1.6, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0.8, in: [S(hgl(A, [[B * 0.4, G.ny + 2], [B + 3.6, G.ny + 2.6]], false), T.s, 0.7, 0.6), S(hgl(A, [[B * 0.4, G.my], [B + 3.2, G.my + 0.6]], false), T.s, 0.7, 0.6)] });
      lijn(V, 'masker', pad(A.H).M(B * 0.3, y0 + 1.6).Q(-1, G.ny - 2, -2.6, G.ny - 1).M(B * 0.25, y1 - 2.6).Q(-0.4, G.my, -2.4, G.ny + 3).d, T.b, 0.8, 1, lijnB(A, 1));
      return;
    }
    const w = B - 0.6;
    const d = hgl(A, [[-w, y0 + 2], [-G.oa, y0 - 0.2], [0, y0 - 1.4], [G.oa, y0 - 0.2], [w, y0 + 2], [w + 0.4, G.my - 2], [w - 2, y1 - 3], [0, y1 + 0.4], [-w + 2, y1 - 3], [-w - 0.4, G.my - 2]], true, 0.85);
    const inn = [F(hel(A, w * 0.55, (y0 + y1) / 2 + 1, w * 0.45, (y1 - y0) * 0.45), T.s, 0.4), F(hel(A, -w * 0.4, y0 + 3, w * 0.4, 2.4), T.h, 0.45)];
    if (lg > 0) for (const t of [0.32, 0.55, 0.78]) inn.push(S(hgl(A, [[-w + 0.4, lerp(y0, y1, t) - 0.6], [0, lerp(y0, y1, t) + 0.2], [w - 0.4, lerp(y0, y1, t) - 0.6]], false), T.s, 0.7, 0.65));
    if (lg > 0) inn.push(S(hgl(A, [[-G.oa, y0 + 0.6], [0, y0 - 0.4], [G.oa, y0 + 0.6]], false), mix(T.b, '#ffffff', 0.25), 0.7, 0.6));   // neusbeugel
    if (lg > 1) inn.push(stiksel(hgl(A, [[-w + 0.8, y0 + 2.4], [0, y0 - 0.2], [w - 0.8, y0 + 2.4]], false), T.h, 0.3, 0.5));
    vorm(V, 'masker', d, T, { sx: 2, sy: 1, hx: 0.8, hy: 0.6, rw: 1, in: inn });
    for (const sg of [-1, 1]) lijn(V, 'masker', pad(A.H).M(sg * w, y0 + 2.4).Q(sg * (B + 1.6), G.oy + 3, sg * (B + 1.2), G.ny - 1).M(sg * (w + 0.3), G.my - 1).Q(sg * (B + 2), G.my - 2, sg * (B + 1.4), G.ny + 3).d, T.b, 0.8, 1, lijnB(A, 1));
  };
  // Nekwarmer: buis van de hals tot over de neus, met plooien rond de hals.
  TEKEN.nekwarmer = function (V, A, stuk) {
    const G = A.G, B = A.B, lg = A.lodG, T = tonenStof(kleurHex(stuk.c, '#1c1c1f'));
    const y0 = G.ny - 3.6, yn = 40;
    if (A.kant === 'zij') {
      const d = hgl(A, [[-B * 0.55, y0 + 3], [B + 1.6, y0 - 0.4], [B + 4.6, G.ny + 0.4], [B + 3.6, G.my + 2], [B + 1, G.kinY + 2], [B * 0.4, yn], [-B * 0.6, yn + 1], [-B * 0.8, G.my]], true, 0.85);
      vorm(V, 'masker', d, T, { sx: 2.2, sy: 1, hx: 0.8, hy: 0.6, rw: 1, in: [S(hgl(A, [[-B * 0.4, G.kinY + 4], [B * 0.6, G.kinY + 3]], false), T.s, 0.9, 0.6), S(hgl(A, [[-B * 0.5, G.kinY + 9], [B * 0.4, G.kinY + 8]], false), T.s, 0.9, 0.6), F(hel(A, B * 0.5, G.ny, 3, 2), T.h, 0.4)] });
      return;
    }
    const w = B + 0.6;
    if (A.kant === 'achter') {
      vorm(V, 'masker', hgl(A, [[-w, G.ny - 1], [0, G.ny - 2.4], [w, G.ny - 1], [w - 2, yn], [0, yn + 1], [-w + 2, yn]], true, 0.85), T, { sx: 2.4, sy: 1, in: [S(hgl(A, [[-w + 1, G.kinY + 4], [0, G.kinY + 5], [w - 1, G.kinY + 4]], false), T.s, 0.9, 0.6)] });
      return;
    }
    const d = hgl(A, [[-w, y0 + 2.6], [-G.oa, y0 - 0.2], [0, y0 - 1.2], [G.oa, y0 - 0.2], [w, y0 + 2.6], [w + 0.6, G.kinY], [w - 1.4, yn - 2], [0, yn + 1], [-w + 1.4, yn - 2], [-w - 0.6, G.kinY]], true, 0.85);
    const inn = [F(hel(A, w * 0.55, G.kinY, w * 0.45, 14), T.s, 0.4), F(hel(A, -w * 0.45, y0 + 3, w * 0.35, 2.4), T.h, 0.45)];
    if (lg > 0) for (const [y, a] of [[G.kinY + 2, 0.7], [G.kinY + 6, 0.6], [G.kinY + 10, 0.55]]) inn.push(S(hgl(A, [[-w + 0.6, y - 1], [0, y + 1.2], [w - 0.6, y - 1]], false), T.s, 1, a));
    if (lg > 0) inn.push(S(hgl(A, [[-G.oa, y0 + 0.8], [0, y0 - 0.2], [G.oa, y0 + 0.8]], false), T.h, 0.8, 0.5), F(hel(A, G.nx - 0.4, G.ny - 0.6, 2.6, 2), T.h, 0.35));
    if (lg > 0 && stuk.id === 'nekwarmer') inn.push(F(hel(A, -w * 0.5, G.kinY + 6, 1.6, 1.2), '#2a2a2e', 0.9), F(hel(A, -w * 0.5 - 0.6, G.kinY + 5.8, 0.4, 0.4), '#c9a54a', 1), F(hel(A, -w * 0.5 + 0.6, G.kinY + 5.8, 0.4, 0.4), '#c9a54a', 1));
    vorm(V, 'masker', d, T, { sx: 2.2, sy: 1, hx: 0.8, hy: 0.6, rw: 1, in: inn });
  };

  // Grill: gouden (of diamanten) tanden tussen de lippen; de rusttoestand laat ze net zien.
  TEKEN.grill = function (V, A, stuk) {
    const G = A.G, lg = A.lodG, dia = stuk.id === 'diagrill';
    if (A.kant === 'achter') return;
    const M = tonenMetaal(kleurHex(stuk.c, '#c9a54a'));
    const zij = A.kant === 'zij', mw = (G.mw || 5) * 0.72, my = G.my + 0.6;
    const x0 = zij ? A.B - 1.6 : G.mx - mw, x1 = zij ? A.B + 0.6 : G.mx + mw;
    const d = hgl(A, [[x0, my - 0.5], [(x0 + x1) / 2, my - 0.9], [x1, my - 0.5], [x1 - 0.4, my + 0.8], [(x0 + x1) / 2, my + 1.1], [x0 + 0.4, my + 0.8]], true, 0.8);
    const inn = [];
    if (lg > 0) for (let i = 1; i < (zij ? 2 : 4); i++) { const x = lerp(x0, x1, i / (zij ? 2 : 4)); inn.push(S(pad(A.H).M(x, my - 0.7).L(x, my + 0.9).d, M.d, 0.3, 0.8)); }
    if (lg > 0) inn.push(F(hel(A, lerp(x0, x1, 0.3), my - 0.2, 0.5, 0.3), M.glim, 0.95));
    if (dia && lg > 0) for (let i = 0; i < 5; i++) inn.push(F(hel(A, lerp(x0, x1, (i + 0.5) / 5), my + (i % 2 ? 0.4 : -0.2), 0.3, 0.3), '#ffffff', 0.95));
    vorm(V, 'grill', d, M, { sx: 0.3, sy: 0.3, hx: 0.2, hy: 0.2, rw: 0.2, lw: 0.6, in: inn });
  };

  /* ---------------------------------------------------------------- oor ---- */
  function oorlellen(A) { return Object.keys(A.oorlel).map((sg) => ({ sg: +sg, p: A.oorlel[sg] })); }
  function metaalVan(stuk) {
    const hex = kleurHex(stuk.c, '#c0c4c8');
    return stuk.mat === 'metaal' || isMetaal(stuk.c) || stuk.c && /staal/.test(stuk.c.id) ? tonenMetaal(hex) : tonenLeer(hex);
  }
  TEKEN.oorring = function (V, A, stuk) {
    const M = metaalVan(stuk), groot = stuk.id === 'creolen', lg = A.lodG;
    const r = groot ? 4.6 : 1.9;
    for (const { sg, p } of oorlellen(A)) {
      const cx = p[0] + (A.kant === 'zij' ? 0 : sg * 0.4), cy = p[1] + r - 0.2;
      const ring = hel(A, cx, cy, r * (A.kant === 'zij' ? 0.85 : 0.55), r);
      lijn(V, 'oor', ring, M.d, (groot ? 1.1 : 0.8) + 0.35, 1, lijnB(A, 1.3));
      lijn(V, 'oor', ring, M.b, groot ? 1.1 : 0.8, 1, lijnB(A, 1));
      if (lg > 0) lijn(V, 'oor', pad(A.H).M(cx - r * 0.5, cy - r * 0.6).Q(cx - r * 0.62, cy, cx - r * 0.4, cy + r * 0.55).d, M.glim, 0.35, 0.9);
      if (groot && lg > 0) lijn(V, 'oor', pad(A.H).M(cx + r * 0.45, cy + r * 0.5).Q(cx + r * 0.55, cy, cx + r * 0.4, cy - r * 0.4).d, M.lucht, 0.35, 0.8);
    }
  };
  TEKEN.oordop = function (V, A, stuk) {
    const T = tonenLeer(kleurHex(stuk.c, '#ecebe6')), lg = A.lodG;
    for (const { sg, p } of oorlellen(A)) {
      if (A.kant === 'achter') { vorm(V, 'oor', hel(A, sg * (A.B + 1.6), A.G.ny - 3, 1.4, 1.6), T, { sx: 0.3, sy: 0.3, lw: 0.8 }); continue; }
      const x = A.kant === 'zij' ? p[0] + 0.6 : p[0] - sg * 1.2, y = p[1] - 5;
      vorm(V, 'oor', hel(A, x, y, 1.8, 1.7), T, { sx: 0.5, sy: 0.4, hx: 0.3, hy: 0.2, rw: 0.4, lw: 0.9, in: [lg > 0 ? F(hel(A, x - 0.5, y - 0.6, 0.6, 0.4), T.glim, 0.9) : null] });
      vorm(V, 'oor', hgl(A, [[x - 0.6, y + 1], [x + 0.6, y + 1], [x + 0.5, y + 5], [x - 0.5, y + 5]], true), T, { sx: 0.3, sy: 0.3, hx: 0.2, hy: 0.2, rw: 0.3, lw: 0.8 });
    }
  };
  TEKEN.oorhanger = function (V, A, stuk) {
    const goud = stuk.c && stuk.c.id === 'goud';
    const P = goud ? tonenMetaal('#c9a54a') : parelTonen(kleurHex(stuk.c, '#ecebe6'));
    const M = tonenMetaal('#c9a54a'), lg = A.lodG;
    for (const { sg, p } of oorlellen(A)) {
      const x = p[0] + (A.kant === 'zij' ? 0 : sg * 0.3), y = p[1];
      lijn(V, 'oor', pad(A.H).M(x, y).L(x, y + 3).d, M.b, 0.45, 1, lijnB(A, 0.9));
      vlak(V, 'oor', hel(A, x, y, 0.6, 0.6), M.b, 1);
      vorm(V, 'oor', hel(A, x, y + 4.6, 1.7, 1.9), P, { sx: 0.5, sy: 0.5, hx: 0.3, hy: 0.3, rw: 0.5, lw: 0.8, in: [lg > 0 ? F(hel(A, x - 0.5, y + 3.9, 0.55, 0.45), '#ffffff', 0.95) : null, lg > 0 ? F(hel(A, x + 0.4, y + 5.6, 0.9, 0.5), mix(P.b, '#c48a8f', 0.4), 0.4) : null] });
    }
  };
  function parelTonen(hex) {   // parel: zacht, met een roze en een blauwe glans
    const t = tonenStof(hex);
    return Object.assign({}, t, { b: mix(hex, '#f4efe6', 0.3), h: '#fffaf2', s: mix(hex, '#9a9aa8', 0.35), r: '#cfe0f0', l: mix(hex, '#5a5560', 0.6) });
  }
  TEKEN.oorknop = function (V, A, stuk) {
    const wit = !(stuk.c && stuk.c.id === 'zwart'), lg = A.lodG;
    const M = tonenMetaal('#c0c4c8');
    for (const { sg, p } of oorlellen(A)) {
      const x = p[0] + (A.kant === 'zij' ? 0 : sg * 0.2), y = p[1] - 0.6;
      vlak(V, 'oor', hel(A, x, y, 1.25, 1.25), M.d, 1);
      vlak(V, 'oor', hel(A, x, y, 0.95, 0.95), wit ? '#e9f2fa' : '#1c1c22', 1);
      if (lg > 0) {
        vlak(V, 'oor', pad(A.H).M(x - 0.95, y).L(x, y - 0.95).L(x + 0.95, y).L(x, y + 0.95).Z().d, wit ? '#b8cde0' : '#3a3a46', 0.7);
        vlak(V, 'oor', hel(A, x - 0.35, y - 0.35, 0.32, 0.32), '#ffffff', 1);
      }
    }
  };

  const uit = { teken, snitten: SNITTEN, BRIL };
  if (Snit && Snit.zet) Snit.zet('gezicht-oor', uit);
  if (NODE) module.exports = uit;
  else wortel.OW.Persoon.snitB['gezicht-oor'] = uit;
}(typeof globalThis !== 'undefined' ? globalThis : this));
