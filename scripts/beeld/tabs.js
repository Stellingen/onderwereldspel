'use strict';
// Sfeerbeelden per tab van de site (M5-04). viewBox 0 0 1600 686 (21:9).
// Onderwerp binnen x 285-1315 (snede 3:2 op 390 px), het liefst x 700-1250; links donker voor de tekst.
// Doel per bestand: klein (rond 8 KB onverpakt) en weinig elementen (≤ 150), dus paden met dezelfde stijl samengevoegd.
const { d, rng, meng, Tekening, ellD, precisie } = require('./bouwdoos');

const W = 1600, H = 686;
function nieuw() { precisie(0); return new Tekening(W, H); }

// zachte kleurzweem, donkere linkerkant voor de tekst en een vignet
function afwerking(t, zweem, sterkte = .16) {
  t.vlak({ f: t.rad('zw', [[0, zweem, sterkte], [1, zweem, 0]], { cx: .62, cy: .42, r: .62 }) }, 0, 0, W, H);
  t.vlak({ f: t.lin('dl', [[0, '#04070b', .82], [.34, '#04070b', .38], [.52, '#04070b', 0]], [0, 0, 1, 0]) }, 0, 0, W, H);
  t.vlak({ f: t.rad('vg', [[.62, '#000', 0], [1, '#000', .62]], { r: .74 }) }, 0, 0, W, H);
}
function gloed(t, x, y, r, kleur, o = .6, id) {
  t.cirkel({ f: t.rad(id || 'gl' + kleur.slice(1), [[0, kleur, o], [.35, kleur, o * .35], [1, kleur, 0]]) }, x, y, r);
}
function regen(t, o = .2, kleur = '#c8d3ea', zaad = 5, lengte = 40) {
  const r = rng(zaad);
  let p = '';
  for (let i = 0; i < 12; i++) { const x = r.int(0, 150), y = r.int(0, 210), l = r.int(lengte * .5, lengte); p += d`M${x} ${y}l${-l / 6} ${l}`; }
  t.def('rg', `<pattern id="rg" width="151" height="211" patternUnits="userSpaceOnUse"><path d="${p}" stroke="${kleur}" stroke-opacity="${o}" stroke-width="1.5" stroke-linecap="round"/></pattern>`);
  t.vlak({ f: 'url(#rg)' }, 0, 0, W, H);
}
// lijnen naar een verdwijnpunt
function naarVp(vp, x, y, t) { return [x + (vp[0] - x) * t, y + (vp[1] - y) * t]; }

// ------------------------------------------------------------------ Spel: straat onder een brug
function spel() {
  const t = nieuw();
  const vp = [1000, 430];
  // verte: straat voorbij de brug, lucht met stadsgloed
  t.vlak({ f: t.lin('lu', [[0, '#0b1220'], [.55, '#1e2236'], [.72, '#4a3a33'], [1, '#14141a']]) }, 0, 0, W, H);
  const r = rng(3);
  let pand = '', raam = '';
  for (let x = 560; x < 1480; x += r.int(40, 70)) {
    const w = r.int(40, 70), h = r.int(60, 160);
    pand += d`M${x} 440V${440 - h}h${w}V440z`;
    for (let y = 440 - h + 12; y < 430; y += 16) for (let xx = x + 6; xx < x + w - 8; xx += 13) if (r() < .3) raam += d`M${xx} ${y}h6v8h-6z`;
  }
  t.pad({ f: '#151826' }, pand);
  t.pad({ f: '#f2b45c', o: .7 }, raam);
  gloed(t, 1000, 420, 520, '#ffb65c', .32, 'gv');
  // straat: asfalt, stoepranden en strepen naar het verdwijnpunt
  t.pad({ f: t.lin('st', [[0, '#1a1a20'], [1, '#07080b']]) }, d`M0 ${H}V560L${vp[0] - 120} 440h240L${W} 560V${H}z`);
  t.pad({ f: '#2a2a33' }, d`M0 600L${vp[0] - 120} 440h18L60 ${H}H0zM${W} 600L${vp[0] + 120} 440h-18L${W - 60} ${H}z`);
  let streep = '';
  for (const [a, b] of [[.05, .2], [.3, .45], [.55, .66], [.74, .82]]) {
    const [x1, y1] = naarVp([vp[0], 440], 1000, H, a), [x2, y2] = naarVp([vp[0], 440], 1000, H, b);
    const w1 = 14 * (1 - a), w2 = 14 * (1 - b);
    streep += d`M${x1 - w1} ${y1}L${x2 - w2} ${y2}h${2 * w2}L${x1 + w1} ${y1}z`;
  }
  t.pad({ f: '#c9a24a', o: .5 }, streep);
  // brug: onderkant met liggers, voorrand en pijlers
  t.pad({ f: '#0c0d12' }, d`M0 0H${W}V270L${W - 260} 230H260L0 270z`);
  let ligger = '';
  for (let i = 0; i < 7; i++) { const y = 30 + i * 30; ligger += d`M${120 + i * 26} ${y}H${W - 120 - i * 26}v6H${120 + i * 26}z`; }
  t.pad({ f: '#1d1c22' }, ligger);
  t.pad({ f: t.lin('rd', [[0, '#3c3027'], [.5, '#a07a4a'], [1, '#3c3027']], [0, 0, 1, 0]) }, d`M0 270L260 230H${W - 260}L${W} 270v26L${W - 260} 254H260L0 296z`);
  let klink = '';
  for (let x = 280; x < W - 280; x += 34) klink += d`M${x} 241h4v4h-4z`;
  t.pad({ f: '#f0c47c', o: .55 }, klink);
  // pijlers (baksteen, randlicht aan de binnenkant)
  t.pad({ f: '#120f10' }, d`M250 ${H}V260h170V${H}zM${W - 420} ${H}V260h170V${H}z`);
  t.pad({ f: '#7c5634', o: .8 }, d`M412 ${H}V280h8V${H}zM${W - 420} ${H}V280h8V${H}z`);
  let voeg = '';
  for (let y = 300; y < H; y += 22) voeg += d`M250 ${y}h162v2H250zM${W - 412} ${y}h162v2h-162z`;
  t.pad({ f: '#000', o: .5 }, voeg);
  // lamp onder de brug met lichtbundel en poel
  t.pad({ f: t.lin('bu', [[0, '#ffd690', .42], [1, '#ffb050', 0]]) }, d`M985 300h30l190 370H795z`);
  t.ellips({ f: t.rad('po', [[0, '#ffcf80', .55], [1, '#ffaa50', 0]]) }, 1000, 640, 300, 60);
  t.pad({ f: '#0a0a0e' }, d`M998 254h4v28h-4zM976 282h48l-8 18h-32z`);
  t.pad({ f: '#fff0c8' }, d`M984 298h32v6h-32z`);
  gloed(t, 1000, 300, 150, '#ffc970', .8, 'gl');
  // geparkeerde auto rechts, achterlichten
  t.pad({ f: '#0b0c11' }, d`M1080 640v-46q4-24 40-30l70-8 40-36q14-10 40-10h90q28 0 44 14l40 36q40 6 46 30v50z`);
  t.pad({ f: '#58606f', o: .6 }, d`M1196 548l38-32q12-8 36-8h90q22 0 36 12l30 28h-46l-20-26h-100l-22 26z`);
  t.pad({ f: '#06070a' }, ellD(1165, 642, 30, 30) + ellD(1385, 642, 30, 30));
  t.pad({ f: '#ff3b30' }, d`M1442 586h12v14h-12z`);
  gloed(t, 1448, 594, 70, '#ff3b30', .5, 'ar');
  // natte weerkaatsing van lamp en achterlicht
  t.pad({ f: '#ffc36a', o: .35 }, d`M990 560h20v126h-20z`);
  t.pad({ f: '#ff4a3a', o: .3 }, d`M1442 650h12v36h-12z`);
  regen(t, .14, '#d8c7a0', 3, 30);
  afwerking(t, '#E9B949');
  return t;
}

// ------------------------------------------------------------------ Klussen: steeg met deur en koevoet
function klussen() {
  const t = nieuw();
  const vp = [930, 400];
  t.vlak({ f: t.lin('lu', [[0, '#090b12'], [.5, '#251a1a'], [1, '#0c0b0d']]) }, 0, 0, W, H);
  // einde van de steeg: lichte straat met gloed
  gloed(t, 940, 420, 380, '#ff9a4a', .5, 'ev');
  t.pad({ f: '#2a1d17' }, d`M790 250h280v280H790z`);
  t.pad({ f: '#ffb46a', o: .55 }, d`M820 300h40v60h-40zM900 280h60v90h-60zM1000 310h40v50h-40z`);
  gloed(t, 940, 470, 160, '#ffcf8a', .55, 'el');
  // muren in perspectief
  const muurL = d`M0 0L790 250V530L0 ${H}z`, muurR = d`M${W} 0L1070 250V530L${W} ${H}z`;
  t.pad({ f: t.lin('ml', [[0, '#0d0b0c'], [.7, '#2a1f1d'], [1, '#4a3226']], [0, 0, 1, 0]) }, muurL);
  t.pad({ f: t.lin('mr', [[0, '#5a3a26'], [.35, '#2a1e1c'], [1, '#0e0c0d']], [0, 0, 1, 0]) }, muurR);
  // voegen naar het verdwijnpunt
  let voeg = '';
  for (let i = 1; i < 16; i++) {
    const yl = i * H / 16, ylv = 250 + (530 - 250) * i / 16;
    voeg += d`M0 ${yl}L790 ${ylv}M${W} ${yl}L1070 ${ylv}`;
  }
  t.pad({ f: 'none', s: '#000', so: .45, sw: 2 }, voeg);
  // grond: natte klinkers en een plas met de lamp erin
  t.pad({ f: t.lin('gr', [[0, '#2a201c'], [1, '#08080a']]) }, d`M0 ${H}L790 530h280L${W} ${H}z`);
  t.ellips({ f: t.rad('pl', [[0, '#ffb66a', .5], [1, '#ff9a4a', 0]]) }, 1180, 620, 230, 40);
  // deur in de rechtermuur met een kier licht
  const ml = (x, y0) => y0 + (vp[1] - y0) * 0; // muur loopt rechtop; hoogtes via verdwijnpunt
  void ml;
  const yb = (x) => 530 + (x - 1070) * 156 / 530; // vloerlijn rechts
  const yt = (x, h) => vp[1] + (h - vp[1]) * (x - vp[0]) / (1250 - vp[0]);
  const x1 = 1250, x2 = 1390;
  t.pad({ f: '#151314' }, d`M${x1 - 14} ${yb(x1 - 14)}V${yt(x1 - 14, 286)}L${x2 + 14} ${yt(x2 + 14, 286)}V${yb(x2 + 14)}z`);
  t.pad({ f: t.lin('de', [[0, '#3a4440'], [1, '#1c2220']]) }, d`M${x1} ${yb(x1)}V${yt(x1, 300)}L${x2} ${yt(x2, 300)}V${yb(x2)}z`);
  t.pad({ f: 'none', s: '#000', so: .4, sw: 3 }, d`M${x1 + 16} ${yt(x1 + 16, 330)}L${x2 - 16} ${yt(x2 - 16, 330)}V${yb(x2 - 16) - 30}L${x1 + 16} ${yb(x1 + 16) - 30}z`);
  t.pad({ f: '#ffd89a' }, d`M${x1} ${yb(x1)}V${yt(x1, 300)}h5V${yb(x1)}z`);
  t.pad({ f: '#ffcf7a', o: .5 }, d`M${x1 + 5} ${yb(x1)}L${x1 - 90} ${yb(x1) + 30}L${x1 - 30} ${yb(x1) + 46}z`);
  t.pad({ f: '#c9a24a' }, ellD(x2 - 22, yt(x2 - 22, 470), 5, 6));
  // lamp met kooi boven de deur
  const lx = 1320, ly = yt(1320, 262);
  t.pad({ f: '#0c0b0c' }, d`M${lx - 24} ${ly - 18}h48v8h-48zM${lx - 3} ${ly - 10}h6v8h-6z`);
  t.pad({ f: '#ffe0a0' }, ellD(lx, ly + 8, 14, 12));
  t.pad({ f: 'none', s: '#1a1414', sw: 2 }, d`M${lx - 14} ${ly + 8}h28M${lx} ${ly - 4}v24`);
  gloed(t, lx, ly + 8, 300, '#ffa65a', .55, 'dl2');
  // koevoet tegen de muur, staal met warme glans
  t.pad({ f: 'none', s: '#2a2c30', sw: 11, lc: 'round', lj: 'round' }, d`M1196 620L1166 370q-4-26 16-32l18-2`);
  t.pad({ f: 'none', s: '#d9cbb4', sw: 3, lc: 'round', lj: 'round' }, d`M1200 612L1171 372q-2-20 14-26`);
  t.pad({ f: 'none', s: '#2a2c30', sw: 11, lc: 'round' }, d`M1196 620l30 6`);
  t.pad({ f: '#000', o: .45 }, d`M1196 626l40-4 60 12-60 10z`);
  // container links, buizen rechts
  t.pad({ f: '#16201e' }, d`M520 620V500l200-30v112z`);
  t.pad({ f: '#3a4a44', o: .8 }, d`M520 500l200-30v8l-200 30z`);
  t.pad({ f: 'none', s: '#0a0909', sw: 10 }, d`M1470 0V${H}M1520 0V${H}`);
  t.pad({ f: 'none', s: '#a0703f', so: .5, sw: 2 }, d`M1466 0V${H}M1516 0V${H}`);
  // stoom uit een rooster
  t.pad({ f: '#d6c4b0', o: .08 }, ellD(860, 470, 60, 120) + ellD(900, 380, 50, 90));
  regen(t, .12, '#e0c7a8', 7, 28);
  afwerking(t, '#EF8E4E');
  return t;
}

// ------------------------------------------------------------------ Pixelstad: stad schuin van boven met verkeer
function pixelstad() {
  const t = nieuw();
  t.vlak({ f: t.lin('lu', [[0, '#0a1418'], [1, '#050a0c']]) }, 0, 0, W, H);
  const T = 56, ox = 900, oy = -120;
  const p = (i, j, z = 0) => [ox + (i - j) * T, oy + (i + j) * T / 2 - z];
  // grond en wegen
  const r = rng(9);
  const weg = (i) => i % 4 === 0;
  let asfalt = '', streep = '';
  const N = 15;
  for (let i = -2; i < N; i++) for (let j = -2; j < N; j++) {
    if (!(weg(i) || weg(j))) continue;
    const [a, b] = p(i, j), [c, e] = p(i + 1, j), [f, g2] = p(i + 1, j + 1), [h, k] = p(i, j + 1);
    asfalt += d`M${a} ${b}L${c} ${e}L${f} ${g2}L${h} ${k}z`;
    if (weg(i) && !weg(j)) { const [x1, y1] = p(i + .5, j + .2), [x2, y2] = p(i + .5, j + .55); streep += d`M${x1} ${y1}L${x2} ${y2}`; }
    if (weg(j) && !weg(i)) { const [x1, y1] = p(i + .2, j + .5), [x2, y2] = p(i + .55, j + .5); streep += d`M${x1} ${y1}L${x2} ${y2}`; }
  }
  t.pad({ f: '#121c1f' }, asfalt);
  t.pad({ f: 'none', s: '#9FE2D9', so: .25, sw: 2 }, streep);
  // verkeer: lichtsporen over de wegen (koplampen wit, achterlichten rood), vervaagd
  let wit = '', rood = '';
  for (let n = 0; n < 26; n++) {
    const lang = r.int(1, 3);
    if (r() < .5) { const i = r.int(0, 3) * 4, j = r.int(-1, N - 4); const [x1, y1] = p(i + .3, j), [x2, y2] = p(i + .3, j + lang); wit += d`M${x1} ${y1}L${x2} ${y2}`; const [x3, y3] = p(i + .7, j + 1), [x4, y4] = p(i + .7, j + 1 + lang); rood += d`M${x3} ${y3}L${x4} ${y4}`; }
    else { const j = r.int(0, 3) * 4, i = r.int(-1, N - 4); const [x1, y1] = p(i, j + .3), [x2, y2] = p(i + lang, j + .3); wit += d`M${x1} ${y1}L${x2} ${y2}`; const [x3, y3] = p(i + 1, j + .7), [x4, y4] = p(i + 1 + lang, j + .7); rood += d`M${x3} ${y3}L${x4} ${y4}`; }
  }
  t.def('vg2', '<filter id="vg2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>');
  t.pad({ f: 'none', s: '#fff2d0', sw: 7, lc: 'round', fl: 'url(#vg2)' }, wit);
  t.pad({ f: 'none', s: '#ff4038', sw: 7, lc: 'round', fl: 'url(#vg2)' }, rood);
  t.pad({ f: 'none', s: '#fffaf0', sw: 2, lc: 'round' }, wit);
  t.pad({ f: 'none', s: '#ff8a80', sw: 2, lc: 'round' }, rood);
  // gebouwen per diagonaal (geen overlap binnen een diagonaal), achter naar voor
  t.def('rL', '<pattern id="rL" width="14" height="22" patternUnits="userSpaceOnUse" patternTransform="skewY(26.57)"><rect width="14" height="22" fill="#16302f"/><rect x="4" y="6" width="6" height="9" fill="#ffc46a" fill-opacity=".8"/></pattern>');
  t.def('rR', '<pattern id="rR" width="14" height="22" patternUnits="userSpaceOnUse" patternTransform="skewY(-26.57)"><rect width="14" height="22" fill="#0b1819"/><rect x="4" y="6" width="6" height="9" fill="#9FE2D9" fill-opacity=".35"/></pattern>');
  const diag = {};
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (weg(i) || weg(j) || r() < .12) continue;
    const z = (i % 4 === 2 && j % 4 === 2) ? r.int(110, 220) : r.int(30, 110);
    (diag[i + j] = diag[i + j] || []).push([i + .1, j + .1, z]);
  }
  for (const s of Object.keys(diag).map(Number).sort((a, b) => a - b)) {
    let dak = '', l = '', rr = '', rand = '';
    for (const [i, j, z] of diag[s]) {
      const a = p(i, j, z), b = p(i + .8, j, z), c = p(i + .8, j + .8, z), e = p(i, j + .8, z);
      const b0 = p(i + .8, j), c0 = p(i + .8, j + .8), e0 = p(i, j + .8);
      dak += d`M${a[0]} ${a[1]}L${b[0]} ${b[1]}L${c[0]} ${c[1]}L${e[0]} ${e[1]}z`;
      l += d`M${e[0]} ${e[1]}L${c[0]} ${c[1]}L${c0[0]} ${c0[1]}L${e0[0]} ${e0[1]}z`;
      rr += d`M${c[0]} ${c[1]}L${b[0]} ${b[1]}L${b0[0]} ${b0[1]}L${c0[0]} ${c0[1]}z`;
      rand += d`M${e[0]} ${e[1]}L${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
    }
    t.pad({ f: '#1f3a3a' }, dak);
    t.pad({ f: 'url(#rL)' }, l);
    t.pad({ f: 'url(#rR)' }, rr);
    t.pad({ f: 'none', s: '#9FE2D9', so: .4, sw: 1.5 }, rand);
  }
  // straatlantaarns als stippen langs de wegen
  let lamp = '';
  for (let i = 0; i < N; i += 4) for (let j = 0; j < N; j += 2) { const [x, y] = p(i - .05, j); lamp += ellD(x, y, 3, 2); }
  t.pad({ f: '#ffe2a0' }, lamp);
  // nevel van de stad en een koele gloed
  gloed(t, 1000, 320, 700, '#9FE2D9', .14, 'st');
  afwerking(t, '#9FE2D9', .1);
  return t;
}

// ------------------------------------------------------------------ Casino: zaal met tafels en rood licht
function casino() {
  const t = nieuw();
  t.vlak({ f: t.lin('lu', [[0, '#12060a'], [.45, '#2a0b12'], [1, '#08040a']]) }, 0, 0, W, H);
  // achterwand met rode gloed en boog
  gloed(t, 980, 230, 620, '#ff2a3a', .55, 'rw');
  t.pad({ f: '#1a070c' }, d`M300 330V120h1300v210z`);
  t.pad({ f: 'none', s: '#ff4a5a', sw: 5 }, d`M760 330V210a220 120 0 0 1 440 0V330`);
  t.pad({ f: 'none', s: '#ff4a5a', so: .35, sw: 16, fl: 'url(#zg)' }, d`M760 330V210a220 120 0 0 1 440 0V330`);
  t.def('zg', '<filter id="zg" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>');
  // gordijnen in plooien
  let plooi = '', plooiL = '';
  for (let x = 300; x < 760; x += 46) { plooi += d`M${x} 120h46v210h-46z`; plooiL += d`M${x + 8} 120h10v210h-10z`; }
  for (let x = 1200; x < 1600; x += 46) { plooi += d`M${x} 120h46v210h-46z`; plooiL += d`M${x + 8} 120h10v210h-10z`; }
  t.pad({ f: '#4a0c16' }, plooi);
  t.pad({ f: '#a0283a', o: .45 }, plooiL);
  // plafond met lijst en goud
  t.pad({ f: '#0a0406' }, d`M0 0H${W}V120H0z`);
  t.pad({ f: '#c9a24a', o: .7 }, d`M300 116H${W}v4H300z`);
  // vloer: tapijt met een zacht patroon
  t.def('tp', '<pattern id="tp" width="60" height="30" patternUnits="userSpaceOnUse"><rect width="60" height="30" fill="#1b0810"/><path d="M0 15L30 0 60 15 30 30z" fill="none" stroke="#c9a24a" stroke-opacity=".14"/></pattern>');
  t.vlak({ f: 'url(#tp)' }, 0, 330, W, H - 330);
  t.vlak({ f: t.lin('vl', [[0, '#000', .55], [.4, '#000', .1], [1, '#000', .6]]) }, 0, 330, W, H - 330);
  // tafels: vilt met houten rand, lamp erboven, stoelen eromheen
  const tafels = [[620, 420, 130, 32], [1340, 430, 140, 34], [980, 560, 260, 70]];
  let rand = '', vilt = '', stoel = '', lamp = '', kap = '', kaart = '';
  for (const [x, y, rx, ry] of tafels) {
    rand += ellD(x, y, rx + 12, ry + 6);
    vilt += ellD(x, y - 2, rx, ry);
    for (let k = 0; k < 5; k++) { const a = Math.PI * (.15 + k * .175); const sx = x - Math.cos(a) * (rx + 30), sy = y + Math.sin(a) * (ry + 24); stoel += d`M${sx - rx * .09} ${sy}v${-ry * 1.4}q${rx * .09} ${-ry * .4} ${rx * .18} 0v${ry * 1.4}z`; }
    const ly = y - 210 + (y - 420) * .4;
    lamp += d`M${x - 1} 120h2V${ly}h-2z`;
    kap += d`M${x - rx * .5} ${ly + 30}q${rx * .5} -46 ${rx} 0z`;
    kaart += d`M${x - 20} ${y - 6}h14v10h-14zM${x + 4} ${y - 8}h14v10h-14z`;
  }
  t.pad({ f: '#3a1a10' }, rand);
  t.pad({ f: t.rad('vt', [[0, '#2f7a52'], [1, '#0f3022']], { cy: .35 }) }, vilt);
  t.pad({ f: '#f2ead8', o: .85 }, kaart);
  for (const [x, y, rx] of tafels) {
    const ly = y - 210 + (y - 420) * .4;
    t.pad({ f: t.lin('lb', [[0, '#ffe6a8', .4], [1, '#ffd080', 0]]) }, d`M${x - rx * .48} ${ly + 30}h${rx * .96}l${rx * .5} ${y - ly - 30}h${-rx * 1.96}z`);
  }
  t.pad({ f: '#0a0406' }, lamp);
  t.pad({ f: '#1d4a34' }, kap);
  t.pad({ f: '#120608' }, stoel);
  t.pad({ f: '#c9a24a', o: .35 }, d`M0 500L300 330h4L4 506z`);
  // zilverglans op de stoelranden
  gloed(t, 980, 470, 260, '#ffd080', .25, 'tg');
  afwerking(t, '#D46CAC', .12);
  return t;
}

// ------------------------------------------------------------------ Families: lange tafel onder een lamp
function families() {
  const t = nieuw();
  const vp = [930, 300];
  t.vlak({ f: t.lin('lu', [[0, '#0b0d1a'], [1, '#07070c']]) }, 0, 0, W, H);
  // achterwand met hoog raam (regen, stadslicht) en een schilderij
  t.pad({ f: '#121424' }, d`M560 60h740v330H560z`);
  t.pad({ f: t.lin('rm', [[0, '#1b2440'], [1, '#3a3050']]) }, d`M1060 100h170v260h-170z`);
  t.pad({ f: '#f2b45c', o: .6 }, d`M1080 300h10v12h-10zM1110 280h8v10h-8zM1150 320h12v14h-12zM1190 296h8v10h-8z`);
  t.pad({ f: 'none', s: '#07070c', sw: 8 }, d`M1060 100h170v260h-170zM1145 100v260M1060 230h170`);
  t.pad({ f: '#2a2234' }, d`M640 140h230v150H640z`);
  t.pad({ f: 'none', s: '#a7853e', sw: 6 }, d`M640 140h230v150H640z`);
  t.pad({ f: '#4a3a5a', o: .6 }, d`M660 270q40-80 90-60t100-30v100H660z`);
  // vloer en lange tafel naar achteren
  t.pad({ f: '#0d0c14' }, d`M0 ${H}V420L560 390h740l300 30V${H}z`);
  t.pad({ f: t.lin('tf', [[0, '#3a2418'], [.5, '#5c3a22'], [1, '#1a100c']]) }, d`M330 ${H}L800 380h260l470 306z`);
  t.pad({ f: '#ffd08a', o: .18 }, d`M600 560L870 400h120l240 160z`);
  t.pad({ f: '#140b08' }, d`M330 ${H}L800 380v8L346 ${H}zM1530 ${H}L1060 380v8l454 298z`);
  // stoelen met hoge rug langs beide kanten
  let stoel = '', rug = '';
  for (let k = 0; k < 6; k++) {
    const u = k / 6, sch = 1 - u * .75;
    const xl = 290 + (800 - 290) * u - 40 * sch, xr = 1570 + (1060 - 1570) * u + 40 * sch, y = H - (H - 380) * u;
    stoel += d`M${xl - 40 * sch} ${y - 40 * sch}h${42 * sch}v${-150 * sch}q${-20 * sch} ${-20 * sch} ${-42 * sch} 0z`;
    stoel += d`M${xr - 2 * sch} ${y - 40 * sch}h${42 * sch}v${-150 * sch}q${-20 * sch} ${-20 * sch} ${-42 * sch} 0z`;
    rug += d`M${xl - 36 * sch} ${y - 186 * sch}h${34 * sch}v${3 * sch}h${-34 * sch}zM${xr + 2 * sch} ${y - 186 * sch}h${34 * sch}v${3 * sch}h${-34 * sch}z`;
  }
  // glazen en flessen op tafel
  let glas = '', glans = '';
  for (let k = 0; k < 6; k++) {
    const u = .1 + k * .14, s = 1 - u * .7;
    const xl = 330 + (800 - 330) * u + 70 * s, xr = 1530 + (1060 - 1530) * u - 70 * s, y = H - (H - 380) * u;
    glas += d`M${xl - 7 * s} ${y - 40 * s}h${14 * s}l${-4 * s} ${18 * s}v${16 * s}h${4 * s}v${4 * s}h${-14 * s}v${-4 * s}h${4 * s}v${-16 * s}z`;
    glas += d`M${xr - 7 * s} ${y - 40 * s}h${14 * s}l${-4 * s} ${18 * s}v${16 * s}h${4 * s}v${4 * s}h${-14 * s}v${-4 * s}h${4 * s}v${-16 * s}z`;
    glans += d`M${xl - 4 * s} ${y - 38 * s}h${3 * s}v${12 * s}h${-3 * s}zM${xr - 4 * s} ${y - 38 * s}h${3 * s}v${12 * s}h${-3 * s}z`;
  }
  t.pad({ f: '#1c1424', o: .9 }, glas);
  t.pad({ f: '#ffe0a8', o: .8 }, glans);
  t.pad({ f: '#0e1a12' }, d`M920 470h22v-50l-6-10v-20h-10v20l-6 10z`);
  t.pad({ f: '#ffd89a', o: .7 }, d`M924 466h4v-48h-4z`);
  // lamp laag boven de tafel, kegel licht
  t.pad({ f: '#09080c' }, d`M929 0h2v250h-2z`);
  t.pad({ f: t.lin('kg', [[0, '#ffe2a0', .5], [1, '#ffcf80', 0]]) }, d`M880 290h100l230 330H650z`);
  t.pad({ f: '#2a1c14' }, d`M870 292q60-70 120 0z`);
  t.pad({ f: '#fff2cc' }, ellD(930, 292, 60, 7));
  gloed(t, 930, 300, 340, '#ffc670', .5, 'lg');
  t.pad({ f: '#06060a' }, stoel);
  t.pad({ f: '#8a7fc8', o: .55 }, rug);
  afwerking(t, '#7D8EEE', .14);
  return t;
}

// ------------------------------------------------------------------ Lidmaatschap: bar met menukaart
function lidmaatschap() {
  const t = nieuw();
  t.vlak({ f: t.lin('lu', [[0, '#120a1a'], [1, '#2C1A3C']]) }, 0, 0, W, H);
  // achterbar: spiegel, planken met flessen in tegenlicht
  t.pad({ f: t.lin('sp', [[0, '#3B2350'], [1, '#1a0f26']]) }, d`M380 60h1180v360H380z`);
  gloed(t, 980, 250, 520, '#F2D48A', .3, 'ab');
  const r = rng(13);
  let fles = '', hals = '', licht = '', plank = '';
  for (const y of [180, 300, 410]) {
    plank += d`M380 ${y}h1180v8H380z`;
    for (let x = 400; x < 1540; x += r.int(26, 44)) {
      const h = r.int(50, 86), w = r.int(14, 22);
      fles += d`M${x} ${y}v${-h * .62}q0-10 ${w * .3}-14v${-h * .3}h${w * .4}v${h * .3}q${w * .3} 4 ${w * .3} 14v${h * .62}z`;
      licht += d`M${x + 3} ${y - 6}v${-h * .5}h3v${h * .5}z`;
    }
  }
  t.pad({ f: '#3a1e14' }, fles);
  t.pad({ f: '#F2D48A', o: .7 }, licht);
  t.pad({ f: '#c9a24a' }, plank);
  t.pad({ f: '#F2D48A', o: .25 }, d`M380 188h1180v40H380zM380 308h1180v40H380z`);
  // toonbank: blad met glans, houten front
  t.pad({ f: t.lin('tb', [[0, '#6a4528'], [1, '#1c100c']]) }, d`M0 ${H}V500H${W}V${H}z`);
  t.pad({ f: t.lin('bl', [[0, '#2a1a12'], [.5, '#c9a24a'], [1, '#2a1a12']], [0, 0, 1, 0]) }, d`M0 478H${W}v26H0z`);
  let paneel = '';
  for (let x = 40; x < W; x += 180) paneel += d`M${x} 530h150v130h-150z`;
  t.pad({ f: 'none', s: '#000', so: .35, sw: 4 }, paneel);
  // menukaart rechtop op de toonbank: donker papier, gouden lijn, regels zonder getallen
  t.pad({ f: '#000', o: .5 }, d`M990 480l230-6 30 10-230 6z`);
  t.pad({ f: '#151019' }, d`M1000 482l14-300 200 10-6 296z`);
  t.pad({ f: 'none', s: '#E9B949', sw: 3 }, d`M1018 470l12-268 168 8-4 262z`);
  t.pad({ f: 'none', s: '#E9B949', so: .5, sw: 1.5 }, d`M1028 460l10-246 150 8-4 240z`);
  let regel = '';
  for (let k = 0; k < 8; k++) { const y = 262 + k * 24; regel += d`M${1052 - k * .6} ${y}h${k % 3 === 0 ? 110 : 80}v4h${k % 3 === 0 ? -110 : -80}z`; }
  t.pad({ f: '#EEF0EA', o: .55 }, regel);
  t.pad({ f: '#E9B949' }, d`M1070 230h70v8h-70z` + ellD(1105, 444, 9, 9));
  t.pad({ f: '#fff2c8', o: .25 }, d`M1000 482l14-300 30 2-14 298z`);
  // glas op de toonbank
  t.pad({ f: '#F2D48A', o: .3 }, d`M820 476h40l-6-60h-28z`);
  t.pad({ f: '#fff0c8', o: .7 }, d`M828 470h4v-46h-4z`);
  // hanglampen
  let snoer = '', kap = '';
  for (const x of [640, 980, 1320]) { snoer += d`M${x - 1} 0h2v100h-2z`; kap += d`M${x - 34} 128q34-46 68 0z`; gloed(t, x, 128, 200, '#ffcf80', .45, 'hl'); }
  t.pad({ f: '#0a060c' }, snoer);
  t.pad({ f: '#c9a24a' }, kap);
  // barkrukken vooraan in silhouet
  t.pad({ f: '#07040a' }, d`M600 ${H}l10-120h-30v-16h110v16h-30l10 120h-12l-10-100h-36l-10 100zM1380 ${H}l10-120h-30v-16h110v16h-30l10 120h-12l-10-100h-36l-10 100z`);
  afwerking(t, '#F2D48A', .12);
  return t;
}

// ------------------------------------------------------------------ Verhaal: bezorgscooter in de regen
function verhaal() {
  const t = nieuw();
  t.vlak({ f: t.lin('lu', [[0, '#0a0d16'], [.6, '#1e1a22'], [1, '#0a0a0e']]) }, 0, 0, W, H);
  // winkelpuien met neon achter de regen
  t.pad({ f: '#120f14' }, d`M0 80h1600v440H0z`);
  t.pad({ f: '#2a1810' }, d`M420 300h300v220H420zM1180 280h320v240h-320z`);
  t.pad({ f: '#F58350', o: .55 }, d`M440 320h260v180H440zM1200 300h280v200h-280z`);
  t.pad({ f: 'none', s: '#ffb08a', sw: 6 }, d`M460 260h220M1220 240h240`);
  gloed(t, 570, 380, 300, '#F58350', .4, 'n1');
  gloed(t, 1340, 380, 330, '#F58350', .35, 'n2');
  t.pad({ f: '#1a1218' }, d`M440 400h260v6H440zM1200 400h280v6h-280z`);
  // straat, nat, met weerkaatsing
  t.pad({ f: t.lin('st', [[0, '#1d1618'], [1, '#07070a']]) }, d`M0 520H${W}V${H}H0z`);
  t.pad({ f: '#F58350', o: .22 }, d`M440 530h260v156H440zM1200 530h280v156h-280z`);
  t.pad({ f: '#3a3036' }, d`M0 520H${W}v8H0z`);
  // lantaarn
  t.pad({ f: '#0a0a0e' }, d`M296 520V120h10v400zM270 120h60l-8-20h-44z`);
  t.pad({ f: '#ffe6b0' }, d`M278 122h44l-6 14h-32z`);
  gloed(t, 300, 130, 260, '#ffd08a', .5, 'la');
  // scooter: wielen, kap, zadel, bezorgbox, koplamp naar links
  const sx = 760;
  t.pad({ f: '#000', o: .5 }, ellD(sx + 200, 612, 270, 18));
  t.pad({ f: '#0a0a0d' }, ellD(sx + 40, 572, 46, 46) + ellD(sx + 360, 572, 46, 46));
  t.pad({ f: '#4a4248' }, ellD(sx + 40, 572, 20, 20) + ellD(sx + 360, 572, 20, 20));
  t.pad({ f: t.lin('kp', [[0, '#d9dce4'], [.5, '#8a8e9a'], [1, '#2c2e36']]) }, d`M${sx - 20} 560q0-60 60-90l40-150h40l-10 60q-20 80-10 140h200q40-70 120-60q50 10 60 100z`);
  t.pad({ f: '#1a1a20' }, d`M${sx + 150} 470q60-16 150 0v-10q-70-24-150 0z`);
  t.pad({ f: '#121216' }, d`M${sx + 60} 320l-10-30h60l4 30z`);
  t.pad({ f: 'none', s: '#0e0e12', sw: 8, lc: 'round' }, d`M${sx + 50} 300l-40-10M${sx + 100} 300l30-6`);
  // bezorgbox met streep in de tabkleur
  t.pad({ f: '#16161c' }, d`M${sx + 200} 452V330h170v122z`);
  t.pad({ f: '#F58350' }, d`M${sx + 200} 380h170v16H${sx + 200}z`);
  t.pad({ f: '#ffffff', o: .14 }, d`M${sx + 200} 330h170v12H${sx + 200}z`);
  // koplamp en bundel
  t.pad({ f: '#fff6dc' }, ellD(sx + 40, 330, 12, 10));
  t.pad({ f: t.lin('bd', [[0, '#fff4d0', 0], [1, '#fff4d0', .4]], [0, 0, 1, 0]) }, d`M${sx + 40} 330L${sx - 420} 250v260z`);
  t.pad({ f: '#ff3a30' }, d`M${sx + 400} 470h16v12h-16z`);
  gloed(t, sx + 408, 476, 60, '#ff3a30', .5, 'ar');
  // randlicht van de neon op de kap
  t.pad({ f: 'none', s: '#ffb08a', so: .7, sw: 3 }, d`M${sx + 400} 480q50 10 60 80M${sx + 40} 470l40-150`);
  // spatten en plassen
  let spat = '';
  const r = rng(21);
  for (let n = 0; n < 40; n++) { const x = r.int(0, W), y = r.int(540, 680); spat += ellD(x, y, r.int(6, 16), 2); }
  t.pad({ f: 'none', s: '#ffd2b8', so: .3, sw: 1.2 }, spat);
  regen(t, .3, '#dfe4f2', 21, 46);
  afwerking(t, '#F58350', .1);
  return t;
}

// ------------------------------------------------------------------ Hulp: telefooncel bij een kiosk
function hulp() {
  const t = nieuw();
  t.vlak({ f: t.lin('lu', [[0, '#0a1016'], [.65, '#18222a'], [1, '#090c10']]) }, 0, 0, W, H);
  // huizen in de verte
  t.pad({ f: '#111820' }, d`M0 470V180h160v-40h120v80h200v-60h180v310zM1300 470V160h140v-30h160v340z`);
  t.pad({ f: '#f2b45c', o: .5 }, d`M60 240h20v26H60zM200 280h20v26h-20zM1360 220h20v26h-20zM1500 300h20v26h-20zM360 300h20v26h-20z`);
  // stoep
  t.pad({ f: t.lin('st', [[0, '#202a32'], [1, '#07090c']]) }, d`M0 470H${W}V${H}H0z`);
  t.pad({ f: '#3a4650' }, d`M0 470H${W}v6H0z`);
  // kiosk: dak, luik half open met warm licht
  t.pad({ f: '#0f1418' }, d`M580 560V300h330v260z`);
  t.pad({ f: '#1e2a30' }, d`M560 300l20-40h330l20 40z`);
  t.pad({ f: '#ffcf80' }, d`M610 410h270v110H610z`);
  t.pad({ f: '#2a2a2e' }, d`M610 330h270v80H610z`);
  t.pad({ f: 'none', s: '#000', so: .4, sw: 3 }, d`M610 346h270M610 362h270M610 378h270M610 394h270`);
  t.pad({ f: '#7a5634' }, d`M630 470h50v50h-50zM700 450h40v70h-40zM760 480h60v40h-60z`);
  gloed(t, 745, 470, 260, '#ffb060', .4, 'ki');
  // telefooncel: frame, glas met licht van binnen, toestel
  const cx = 1040;
  gloed(t, cx + 80, 330, 300, '#cfe0ea', .35, 'tc');
  t.pad({ f: '#0a0e12' }, d`M${cx} 590V200h160v390z`);
  t.pad({ f: t.lin('gl2', [[0, '#e6f0f2', .85], [1, '#8ab0c0', .55]]) }, d`M${cx + 14} 240h132v330H${cx + 14}z`);
  t.pad({ f: '#AAB7BC' }, d`M${cx - 6} 196h172v22H${cx - 6}z`);
  t.pad({ f: '#0c1216' }, d`M${cx + 56} 300h48v80h-48z`);
  t.pad({ f: '#2a3238' }, d`M${cx + 62} 306h36v24h-36z`);
  t.pad({ f: 'none', s: '#0c1216', sw: 5, lc: 'round' }, d`M${cx + 66} 384q-6 40 10 70`);
  t.pad({ f: '#ffffff', o: .35 }, d`M${cx + 20} 246h10v318h-10z`);
  t.pad({ f: 'none', s: '#0a0e12', sw: 4 }, d`M${cx + 14} 400h132`);
  // weerkaatsing op de natte stoep
  t.pad({ f: '#cfe0ea', o: .18 }, d`M${cx + 14} 600h132v86H${cx + 14}z`);
  t.pad({ f: '#ffcf80', o: .14 }, d`M610 570h270v116H610z`);
  // lantaarn rechts
  t.pad({ f: '#080b0e' }, d`M1396 600V150h10v450zM1370 150h60l-8-20h-44z`);
  t.pad({ f: '#ffe6b0' }, d`M1378 152h44l-6 14h-32z`);
  gloed(t, 1400, 160, 240, '#ffd08a', .45, 'la');
  regen(t, .2, '#d0dbe6', 31, 36);
  afwerking(t, '#AAB7BC', .12);
  return t;
}

const TABS = { spel, klussen, pixelstad, casino, families, lidmaatschap, verhaal, hulp };
module.exports = { TABS, W, H };
