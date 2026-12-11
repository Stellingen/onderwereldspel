'use strict';
// Openingsbeeld van de startpagina: grachtenstad bij nacht in vijf lagen (M5-04).
// Alle lagen: viewBox 0 0 2560 1200, onderkant gelijk. Licht: maan linksboven het midden (koel), ramen en lantaarns (warm).
const { d, rng, meng, Tekening, ellD } = require('./bouwdoos');

const B = 2560, H = 1200;
const MAAN = { x: 1135, y: 255, r: 50 };
const KADE = 790;          // voet van de grachtenpanden
const WATER3 = 838;        // waterlijn achter de brug
const WATER4 = 985;        // waterlijn aan de brug
const KADE_V = 1078;       // bovenkant kade vooraan
const LANT = [565, 1045, 1525, 2005];

// ---------------------------------------------------------------- laag 1: lucht
function lucht() {
  const t = new Tekening(B, H);
  t.vlak({ f: t.lin('l1-l', [[0, '#03060c'], [.3, '#070c18'], [.5, '#0d1628'], [.62, '#18213a'], [.7, '#2a2840'], [.76, '#3f3043'], [1, '#2a2030']]) }, 0, 0, B, H);
  // sterren, alleen hoog en niet bij de maan
  const r = rng(11);
  let s1 = '', s2 = '';
  for (let i = 0; i < 110; i++) {
    const x = r.tus(0, B), y = r.tus(10, 470);
    if (Math.hypot(x - MAAN.x, y - MAAN.y) < 330) continue;
    const k = r() < .18 ? 2.4 : 1.4;
    if (k > 2) s2 += d`M${x} ${y}h${k}v${k}h${-k}z`; else s1 += d`M${x} ${y}h${k}v${k}h${-k}z`;
  }
  t.pad({ f: '#cfd8f2', o: .45 }, s1);
  t.pad({ f: '#f4f1e2', o: .8 }, s2);
  // maankring
  t.cirkel({ f: t.rad('l1-k', [[0, '#c9d6f5', .26], [.25, '#9fb2e0', .12], [1, '#6f84bd', 0]]) }, MAAN.x, MAAN.y, 620);
  t.cirkel({ f: t.rad('l1-k2', [[.55, '#fff6dc', .35], [1, '#fff6dc', 0]]) }, MAAN.x, MAAN.y, MAAN.r * 2.1);
  // maan met licht linksboven, zeeën
  t.cirkel({ f: t.rad('l1-m', [[0, '#fffdf2'], [.7, '#f1e8c8'], [1, '#d8c99c']], { fx: .38, fy: .35 }) }, MAAN.x, MAAN.y, MAAN.r);
  t.pad({ f: '#b9ab84', o: .38 }, ellD(MAAN.x + 12, MAAN.y - 10, 15, 11) + ellD(MAAN.x - 14, MAAN.y + 14, 11, 8) + ellD(MAAN.x + 18, MAAN.y + 20, 7, 6));
  // wolken: zacht (vervaagd), lijf en een maanrand; verloop rond de maan
  const rand = t.rad('l1-wr', [[0, '#e3e9f8'], [.2, '#8b99c0'], [.55, '#3a4665'], [1, '#232c45']], { user: true, cx: MAAN.x, cy: MAAN.y, r: 1500 });
  const lijf = t.rad('l1-wl', [[0, '#3b4668'], [.3, '#1d2642'], [1, '#0e1427']], { user: true, cx: MAAN.x, cy: MAAN.y, r: 1500 });
  t.def('l1-z', '<filter id="l1-z" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>');
  t.def('l1-z2', '<filter id="l1-z2" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>');
  const wolken = [
    [-120, 150, 820, 46, 3], [600, 96, 380, 26, 4], [1330, 128, 940, 52, 5], [2080, 64, 600, 38, 6],
    [-40, 352, 760, 40, 7], [1560, 356, 1060, 58, 9], [2150, 470, 520, 30, 12],
  ];
  let wr = '', wl = '';
  for (const [x, y, w, h, z] of wolken) { wr += wolk(x - 4, y - 9, w, h, z); wl += wolk(x, y, w, h, z); }
  t.pad({ f: rand, o: .85, fl: 'url(#l1-z2)' }, wr);
  t.pad({ f: lijf, fl: 'url(#l1-z)' }, wl);
  // dunne sliert voor de maan langs
  t.pad({ f: '#2a3452', o: .75, fl: 'url(#l1-z2)' }, wolk(900, MAAN.y + 34, 520, 12, 21));
  t.pad({ f: '#d9e0f2', o: .45, fl: 'url(#l1-z2)' }, wolk(898, MAAN.y + 29, 520, 9, 21));
  return t;
}

function wolk(x, y, w, h, zaad) {
  // een wolkenbank uit platte ellipsen; onderkant vlakker dan de bovenkant
  const r = rng(zaad);
  const n = Math.max(3, Math.round(w / (h * 2.6)));
  let p = '';
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, bol = Math.sin(u * Math.PI);
    const rx = w / n * r.tus(.75, 1.25), ry = h * r.tus(.45, .9) * (.5 + bol * .6);
    p += ellD(x + w * u + r.tus(-.2, .2) * w / n, y - ry * .45 + r.tus(-.15, .15) * h, rx, ry);
  }
  return p + ellD(x + w / 2, y + h * .1, w * .52, h * .28);
}

// ---------------------------------------------------------------- laag 2: verte (Maasoever)
function verte() {
  const t = new Tekening(B, H);
  const achter = t.lin('l2-a', [[0, '#1a2440'], [1, '#33405c']], [0, 180, 0, 760], true);
  const voor = t.lin('l2-v', [[0, '#10172a'], [1, '#2a3550']], [0, 150, 0, 780], true);
  const r = rng(23);
  // verre torens (lichter, lager contrast)
  let a = '', v = '', lwA = '', lwV = '', lk = '', rood = '';
  const torens = (lijst, laag) => {
    for (const [x, w, top, vorm] of lijst) {
      let p;
      if (vorm === 'schuin') p = d`M${x} 820V${top + 40}L${x + w} ${top}V820z`;
      else if (vorm === 'trap') p = d`M${x} 820V${top + 60}h${w * .25}V${top + 25}h${w * .3}V${top}h${w * .45}V820z`;
      else if (vorm === 'blok') p = d`M${x} 820V${top + 90}h${w * .1}V${top + 50}h${w * .5}V${top}h${w * .4}V820z`;
      else if (vorm === 'spits') p = d`M${x} 820V${top + 40}l${w / 2} -30l${w / 2} 30V820zM${x + w / 2 - 2} ${top + 12}h4v-70h-4z`;
      else if (vorm === 'rond') p = d`M${x} 820V${top + 30}q${w / 2} -50 ${w} 0V820z`;
      else p = d`M${x} 820V${top}h${w}V820z`;
      if (laag) a += p; else v += p;
      // verdiepingen met licht
      for (let y = top + 50; y < 780; y += r.int(12, 15)) {
        const q = r();
        if (q < (laag ? .16 : .24)) {
          const x0 = x + 6 + r.int(0, Math.max(0, w - 30)), lw0 = r.tus(6, Math.max(8, w - 12 - (x0 - x)));
          const st = d`M${x0} ${y}h${lw0}v3h${-lw0}z`;
          if (r() < .6) { if (laag) lwA += st; else lwV += st; } else lk += st;
        }
      }
      rood += ellD(x + w / 2, (vorm === 'spits' ? top - 58 : top) - 4, 3.2, 3.2);
    }
  };
  torens([[150, 70, 360, 'recht'], [330, 90, 300, 'trap'], [700, 80, 400, 'rond'], [1180, 70, 380, 'recht'], [1680, 60, 330, 'recht'], [2130, 110, 260, 'blok'], [2400, 80, 380, 'schuin']], true);
  torens([[40, 100, 430, 'schuin'], [610, 70, 470, 'recht'], [905, 95, 300, 'schuin'], [1335, 85, 450, 'trap'], [1850, 130, 205, 'blok'], [2010, 70, 350, 'spits'], [2290, 90, 470, 'recht']], false);
  t.pad({ f: achter }, a);
  t.pad({ f: '#e7b866', o: .34 }, lwA);
  t.pad({ f: voor }, v);
  // Euromast-achtige toren links
  t.pad({ f: voor }, d`M486 820V430h18V820zM472 430h46l-6-14h-34zM466 400h58v14h-58zM480 390h30v-26h-30zM492 364h6V200h-6z`);
  // tuibrug: gebogen pyloon met tuien; brugdek dat door de zijstraat te zien is
  const px = 1565;
  const pyl = t.lin('l2-p', [[0, '#c3cfe8'], [.45, '#8394b8'], [1, '#46557a']], [0, 300, 0, 720], true);
  let tui = '';
  for (let i = 0; i < 9; i++) {
    const ay = 360 + i * 14;
    tui += d`M${px - 8 - i * 3} ${ay}L${px - 110 - i * 115} 706`;
    if (i < 6) tui += d`M${px + 4 - i * 3} ${ay}L${px + 60 + i * 48} 706`;
  }
  t.pad({ f: 'none', s: '#aab8d6', so: .35, sw: 1.5 }, tui);
  t.pad({ f: pyl }, d`M${px - 42} 712l26-150 -2-6c-3-70 2-140 20-210l14 0c-12 70-14 138-8 206l20 160h-14l-14-120 -14 120z`);
  t.pad({ f: '#26324c' }, d`M560 700h1880v12H560z`);
  t.pad({ f: '#ffd590', o: .8 }, Array.from({ length: 34 }, (_, i) => d`M${600 + i * 54} 698h3v3h-3z`).join(''));
  t.pad({ f: '#8fb3df', o: .3 }, lk);
  t.pad({ f: '#f0c06e', o: .5 }, lwV);
  t.pad({ f: '#ff4a3a', o: .85 }, rood);
  // mist aan de voet en dicht naar beneden
  t.vlak({ f: t.lin('l2-m', [[0, '#3c4766', 0], [.55, '#3a4563', .7], [1, '#2b3350']]) }, 0, 560, B, 260);
  t.vlak({ f: '#1c2236' }, 0, 818, B, H - 818);
  return t;
}

// ---------------------------------------------------------------- laag 3: grachtenpanden
const GEVELS = ['#2a2229', '#2c2623', '#232634', '#2a2a33', '#33242a', '#222c31', '#2e2a2c', '#272236'];
function panden() {
  // vaste volgorde, met een zijstraat rond x 1500-1640 waar de tuibrug door te zien is
  const r = rng(37);
  const lijst = [];
  let x = -30;
  const types = ['trap', 'hals', 'tuit', 'lijst', 'klok', 'hals', 'trap', 'lijst', 'klok', 'tuit'];
  let i = 0;
  while (x < B + 30) {
    if (x > 1480 && x < 1560) { x = 1655; continue; }
    let w = r.int(118, 176);
    if (x < 1490 && x + w > 1490) w = Math.max(96, 1490 - x);
    const verd = r.kies([3, 4, 4, 5, 5, 6]) - (w < 120 ? 1 : 0);
    lijst.push({ x, w, verd, type: types[i % types.length], kl: GEVELS[(i * 3) % GEVELS.length], z: i });
    x += w; i++;
  }
  return lijst;
}

function grachten() {
  const t = new Tekening(B, H);
  const r = rng(41);
  const VH = 64; // verdiepingshoogte
  let gevel = {}, rand = '', lijn = '', donker = '', zwart = '';
  let raamL = ['', '', '', ''], raamD = '', glans = '', kruis = '', gloed = '', gordijn = '', deur = '', bovenlicht = '';
  for (const p of panden()) {
    const { x, w, verd, type, kl } = p;
    const top = KADE - verd * VH - 22;
    const m = x + w / 2;
    let g = '';
    let piek = top;
    if (type === 'lijst') {
      g = d`M${x} ${KADE}V${top}h${w}V${KADE}z`;
      lijn += d`M${x - 4} ${top}h${w + 8}v10h${-w - 8}z`;
    } else if (type === 'tuit') {
      piek = top - 70;
      g = d`M${x} ${KADE}V${top}h${w * .2}L${m} ${piek}L${x + w * .8} ${top}h${w * .2}V${KADE}z`;
      rand += d`M${x + w * .2} ${top}L${m} ${piek}L${x + w * .8} ${top}`;
    } else if (type === 'trap') {
      const st = 4, sw = w * .5 / (st + .5), sh = 22;
      let o = '', cx = x, cy = top;
      for (let k = 0; k < st; k++) { o += d`h${sw * .5}v${-sh}h${sw * .5}`; cx += sw; cy -= sh; }
      o += d`H${x + w - (cx - x)}`;
      for (let k = 0; k < st; k++) o += d`h${sw * .5}v${sh}h${sw * .5}`;
      g = d`M${x} ${KADE}V${top}` + o + d`V${KADE}z`;
      piek = cy;
      rand += d`M${x} ${top}` + o;
    } else if (type === 'hals') {
      const hw = w * .32;
      piek = top - 95;
      g = d`M${x} ${KADE}V${top}q${w / 2 - hw} -6 ${w / 2 - hw} -60V${piek + 18}q${hw} -36 ${hw * 2} 0V${top - 60}q0 54 ${w / 2 - hw} 60V${KADE}z`;
      rand += d`M${x} ${top}q${w / 2 - hw} -6 ${w / 2 - hw} -60V${piek + 18}q${hw} -36 ${hw * 2} 0V${top - 60}q0 54 ${w / 2 - hw} 60`;
    } else { // klok
      piek = top - 80;
      g = d`M${x} ${KADE}V${top}c${w * .25} 0 ${w * .22} -36 ${w * .26} -60q${w * .24} -36 ${w * .48} 0c${w * .04} 24 ${w * .01} 60 ${w * .26} 60V${KADE}z`;
      rand += d`M${x} ${top}c${w * .25} 0 ${w * .22} -36 ${w * .26} -60q${w * .24} -36 ${w * .48} 0c${w * .04} 24 ${w * .01} 60 ${w * .26} 60`;
    }
    (gevel[kl] = gevel[kl] || []).push(g);
    // hijsbalk
    zwart += d`M${m - 3} ${piek + 26}h6v-14h28v6h-22v8z`;
    // zijkant in schaduw (rechts, licht komt van linksboven)
    donker += d`M${x + w - 9} ${KADE}V${top + 4}h9V${KADE}z`;
    // ramen
    const kol = Math.max(2, Math.min(4, Math.floor(w / 44)));
    const rb = Math.min(30, w / kol - 18), rh = 40;
    for (let v = 0; v < verd; v++) {
      const yv = KADE - (v + 1) * VH + 10 - (v === 0 ? 0 : 0);
      for (let k = 0; k < kol; k++) {
        const rx = x + (w - 9) * (k + .5) / kol - rb / 2;
        if (v === 0 && k === (p.z % kol)) { // deur met bovenlicht
          deur += d`M${rx - 2} ${KADE}V${yv + 14}h${rb + 4}V${KADE}z`;
          if (r() < .6) bovenlicht += d`M${rx} ${yv + 2}h${rb}v9h${-rb}z`; else raamD += d`M${rx} ${yv + 2}h${rb}v9h${-rb}z`;
          continue;
        }
        const hoog = v === 0 ? rh + 6 : rh - v * 2;
        const aan = r() < (v === 0 ? .3 : .34);
        if (aan) {
          const c = r() < .1 ? 3 : r.int(0, 2);
          raamL[c] += d`M${rx} ${yv}h${rb}v${hoog}h${-rb}z`;
          kruis += d`M${rx + rb / 2 - 1.2} ${yv}h2.4v${hoog}h-2.4zM${rx} ${yv + hoog * .42}h${rb}v2.4h${-rb}z`;
          gloed += d`M${rx - 12} ${yv - 8}h${rb + 24}v${hoog + 34}h${-rb - 24}z`;
          if (r() < .4) gordijn += d`M${rx} ${yv}h${rb * .32}v${hoog}h${-rb * .2}q-2 ${-hoog * .5} ${-rb * .12} ${-hoog}z`;
        } else {
          raamD += d`M${rx} ${yv}h${rb}v${hoog}h${-rb}z`;
          glans += d`M${rx + 2} ${yv + 2}h${rb * .55}l${-rb * .55} ${hoog * .55}z`;
        }
        lijn += d`M${rx - 3} ${yv + hoog}h${rb + 6}v3h${-rb - 6}z`;
      }
    }
    // kelder en stoep
    lijn += d`M${x} ${KADE - 4}h${w}v4h${-w}z`;
  }
  // de rij als groep met id, zodat het water hem kan spiegelen
  t.open({ id: 'l3-rij' });
  Object.entries(gevel).forEach(([kl, ps], i) => {
    const v = t.lin('l3-g' + i, [[0, meng(kl, '#8494c0', .28)], [.35, kl], [1, meng(kl, '#000', .45)]], [0, 380, 0, KADE], true);
    t.pad({ f: v }, ps.join(''));
  });
  // maanlicht van boven over de gevels, donkerder naar de voet
  t.pad({ f: '#05070c', o: .42 }, donker);
  t.pad({ f: 'none', s: '#8e9ab8', so: .55, sw: 3, lj: 'round' }, rand);
  t.pad({ f: '#7d8499', o: .6 }, lijn);
  t.pad({ f: '#ff9a45', o: .5, fl: 'url(#l3-blur)' }, gloed);
  t.pad({ f: '#0b0f1a' }, raamD);
  t.pad({ f: '#3a4868', o: .55 }, glans);
  t.pad({ f: '#ffcf7c' }, raamL[0]);
  t.pad({ f: '#f6a24e' }, raamL[1]);
  t.pad({ f: '#ffe3a6' }, raamL[2]);
  t.pad({ f: '#7fa6d8' }, raamL[3]);
  t.pad({ f: '#b5592a', o: .75 }, gordijn);
  t.pad({ f: '#4a2a18', o: .8 }, kruis);
  t.pad({ f: '#120d0e' }, deur);
  t.pad({ f: '#ffc670' }, bovenlicht);
  t.pad({ f: '#07090f' }, zwart);
  // bomen langs de kade, maanrand linksboven
  let boomR = '', boomL = '';
  for (const [bx, bh, bz] of [[250, 250, 2], [905, 210, 3], [1990, 240, 4], [2420, 260, 5]]) {
    const rb = rng(bz);
    boomL += d`M${bx - 7} ${KADE}l3 ${-bh * .55}l-22 -40 4-3 22 30 2-30h6l1 34 24-28 4 4-26 38 3 ${bh * .55}z`;
    for (let k = 0; k < 40; k++) {
      const a = rb.tus(0, Math.PI * 2), rr = Math.sqrt(rb()) * 100;
      const cx = bx + Math.cos(a) * rr * 1.25, cy = KADE - bh - 10 + Math.sin(a) * rr * .62, s = rb.tus(16, 34);
      boomR += ellD(cx - 4, cy - 5, s, s * .8);
      boomL += ellD(cx, cy, s, s * .8);
    }
  }
  t.pad({ f: '#3d4b66', o: .9 }, boomR);
  t.pad({ f: '#0a0f18' }, boomL);
  t.sluit();
  // zijstraat met lantaarn tussen de panden
  t.cirkel({ f: t.rad('l3-g', [[0, '#ffc770', .6], [1, '#ffa040', 0]]) }, 1600, 690, 90);
  t.pad({ f: '#0a0d14' }, d`M1597 ${KADE}V700h6V${KADE}zM1590 700h20l-4-16h-12z`);
  t.pad({ f: '#ffe2a0' }, d`M1594 698h12l-2-10h-8z`);
  // kade: straat, rand en muur
  t.pad({ f: '#151820' }, d`M0 ${KADE}h${B}v${WATER3 - KADE}H0z`);
  t.pad({ f: '#59617a' }, d`M0 ${KADE + 4}h${B}v6H0z`);
  t.pad({ f: '#0d1018' }, Array.from({ length: 40 }, (_, i) => d`M${i * 66 + 20} ${KADE + 10}h6v-16h-6z`).join(''));
  // water achter de brug, met spiegeling van de rij
  t.vlak({ f: t.lin('l3-w', [[0, '#121c30'], [.4, '#0a1220'], [1, '#060a12']]) }, 0, WATER3, B, H - WATER3);
  t.ruw(`<g mask="url(#l3-mk)"><use href="#l3-rij" transform="matrix(1 0 0 -1 0 ${2 * WATER3})" opacity=".5" filter="url(#l3-golf)"/></g>`);
  t.def('l3-blur', '<filter id="l3-blur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="14"/></filter>');
  t.def('l3-golf', '<filter id="l3-golf" x="0" y="-10%" width="100%" height="120%"><feTurbulence type="turbulence" baseFrequency=".003 .11" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter>');
  t.def('l3-mk', `<mask id="l3-mk" maskUnits="userSpaceOnUse" x="0" y="${WATER3}" width="${B}" height="${H - WATER3}"><rect y="${WATER3}" width="${B}" height="${H - WATER3}" fill="url(#l3-mv)"/></mask>`);
  t.lin('l3-mv', [[0, '#fff', .95], [.6, '#fff', .3], [1, '#fff', 0]]);
  // waterlijn langs de kademuur
  t.pad({ f: '#6f7da0', o: .35 }, d`M0 ${WATER3}h${B}v2H0z`);
  return t;
}

// ---------------------------------------------------------------- laag 4: brug, water, kade vooraan
const BOGEN = [[-40, 120, 930], [330, 130, 925], [800, 160, 905], [1280, 215, 862], [1760, 160, 905], [2230, 130, 925], [2600, 120, 930]];
function dekY(x) { const u = (x - 1280) / 560; return 858 - 38 * Math.exp(-u * u); }

function brug() {
  const t = new Tekening(B, H);
  // water vooraan (dicht) met lantaarnstrepen en rimpels
  t.vlak({ f: t.lin('l4-w', [[0, '#0d1628'], [1, '#05080f']]) }, 0, WATER4 - 4, B, H - WATER4 + 4);
  // de brug als groep, gespiegeld in het water
  t.open({ id: 'l4-b' });
  // gevel van de brug met gaten voor de bogen
  let gat = '';
  for (const [cx, hw, top] of BOGEN) gat += boog(cx, hw, top);
  let dek = d`M-20 ${dekY(-20)}`;
  for (let x = 0; x <= B + 20; x += 40) dek += d`L${x} ${dekY(x)}`;
  const gevel = dek + d`V${WATER4}H-20z` + gat;
  const steen = t.lin('l4-s', [[0, '#6b4634'], [.18, '#3f2b28'], [.55, '#241a1e'], [1, '#141016']], [0, 840, 0, WATER4], true);
  t.def('l4-gp', `<path id="l4-gp" fill-rule="evenodd" d="${gevel}"/>`);
  t.def('l4-bk', '<pattern id="l4-bk" width="36" height="12" patternUnits="userSpaceOnUse"><path d="M0 11.5h36M10 0v12M28 0v-6" stroke="#000" stroke-opacity=".28" stroke-width="1.4"/><path d="M0 .7h36" stroke="#d09a6a" stroke-opacity=".07"/></pattern>');
  t.ruw(`<use href="#l4-gp" fill="${steen}"/><use href="#l4-gp" fill="url(#l4-bk)"/>`);
  // binnenkant van de boog (gewelf) in diepe schaduw
  let gewelf = '';
  for (const [cx, hw, top] of BOGEN) gewelf += d`M${cx - hw} ${WATER4}V${top + (WATER4 - top) * .5}A${hw} ${WATER4 - top} 0 0 1 ${cx + hw} ${top + (WATER4 - top) * .5}V${WATER4}h-14V${top + (WATER4 - top) * .55}A${hw - 14} ${WATER4 - top - 26} 0 0 0 ${cx - hw + 14} ${top + (WATER4 - top) * .55}V${WATER4}z`;
  t.pad({ f: '#07060a', o: .9 }, gewelf);
  // natuurstenen boogrand met voegen
  let ring = '', voeg = '';
  for (const [cx, hw, top] of BOGEN) {
    const ry = WATER4 - top, mid = top + ry * .5;
    ring += d`M${cx - hw - 20} ${WATER4}V${mid}A${hw + 20} ${ry + 20} 0 0 1 ${cx + hw + 20} ${mid}V${WATER4}h-20V${mid}A${hw} ${ry} 0 0 0 ${cx - hw} ${mid}V${WATER4}z`;
    for (let k = 1; k < 14; k++) {
      const a = Math.PI * k / 14;
      const x1 = cx - Math.cos(a) * hw, y1 = mid - Math.sin(a) * ry * .5;
      const x2 = cx - Math.cos(a) * (hw + 20), y2 = mid - Math.sin(a) * (ry * .5 + 20);
      voeg += d`M${x1} ${y1}L${x2} ${y2}`;
    }
  }
  t.pad({ f: t.lin('l4-r', [[0, '#c2b49a'], [.4, '#8a8582'], [1, '#3b3a44']], [0, 860, 0, WATER4], true) }, ring);
  t.pad({ f: 'none', s: '#2a2328', sw: 2 }, voeg);
  // lijst onder de leuning, warm waar een lantaarn staat
  const lw = [[0, '#55596a']];
  for (const lx of LANT) { lw.push([(lx - 180) / B, '#5b5d6a'], [lx / B, '#f0c288'], [(lx + 180) / B, '#5b5d6a']); }
  lw.push([1, '#55596a']);
  const lijst = t.lin('l4-l', lw, [0, 0, B, 0], true);
  let lp = d`M-20 ${dekY(-20) - 6}`;
  for (let x = 0; x <= B + 20; x += 40) lp += d`L${x} ${dekY(x) - 6}`;
  let lo = '';
  for (let x = B + 20; x >= -20; x -= 40) lo += d`L${x} ${dekY(x) + 14}`;
  t.pad({ f: lijst }, lp + lo + 'z');
  // leuning: spijlen en handregel
  let sp = '', hr = d`M-20 ${dekY(-20) - 62}`;
  for (let x = -14; x < B + 14; x += 15) { const y = dekY(x) - 6; sp += d`M${x} ${y}v-52h3.4v52z`; }
  for (let x = 0; x <= B + 20; x += 40) hr += d`L${x} ${dekY(x) - 62}`;
  t.pad({ f: '#0c0d13' }, sp);
  t.pad({ f: 'none', s: '#0c0d13', sw: 7 }, hr);
  t.pad({ f: 'none', s: lijst, sw: 2.2, t: 'translate(0 -3)' }, hr);
  // lantaarns: paal, kap, licht
  let paal = '', kap = '', kern = '';
  for (const lx of LANT) {
    const y0 = dekY(lx) - 6;
    paal += d`M${lx - 9} ${y0}h18l-3-18h-12zM${lx - 4} ${y0 - 18}h8l-1-128h-6zM${lx - 7} ${y0 - 80}h14v6h-14zM${lx - 10} ${y0 - 150}h20v-6h-20z`;
    kap += d`M${lx - 22} ${y0 - 208}h44l-12-14h-20zM${lx - 2} ${y0 - 222}h4v-12h-4zM${lx - 13} ${y0 - 156}l-9-50h4l9 50zM${lx + 13} ${y0 - 156}l9-50h-4l-9 50z`;
    kern += d`M${lx - 17} ${y0 - 205}h34l-8 47h-18z`;
  }
  t.pad({ f: '#0b0c12' }, paal);
  t.pad({ f: '#ffe7b0' }, kern);
  t.pad({ f: '#0b0c12' }, kap);
  t.sluit();
  // licht van de lantaarns: kring en grote halo in de mist
  for (const lx of LANT) {
    const y0 = dekY(lx) - 188;
    t.cirkel({ f: t.rad('l4-h', [[0, '#ffb15a', .28], [.4, '#ff9440', .1], [1, '#ff8a30', 0]]) }, lx, y0, 360);
    t.cirkel({ f: t.rad('l4-k', [[0, '#fff4d2', .95], [.12, '#ffd690', .7], [.4, '#ffae55', .22], [1, '#ff9a40', 0]]) }, lx, y0, 120);
  }
  // spiegeling van de brug
  t.ruw(`<g mask="url(#l4-mk)"><use href="#l4-b" transform="matrix(1 0 0 -1 0 ${2 * WATER4})" opacity=".75" filter="url(#l4-golf)"/></g>`);
  t.def('l4-golf', '<filter id="l4-golf" x="0" y="-10%" width="100%" height="120%"><feTurbulence type="turbulence" baseFrequency=".004 .12" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="30" xChannelSelector="R" yChannelSelector="G"/></filter>');
  t.def('l4-mk', `<mask id="l4-mk" maskUnits="userSpaceOnUse" x="0" y="${WATER4}" width="${B}" height="${KADE_V - WATER4}"><rect y="${WATER4}" width="${B}" height="${KADE_V - WATER4}" fill="url(#l4-mv)"/></mask>`);
  t.lin('l4-mv', [[0, '#fff'], [1, '#fff', .3]]);
  // lantaarnstrepen op het water en maanglinstering
  const r = rng(53);
  let warm = '', koel = '';
  for (const lx of LANT) {
    for (let y = WATER4 + 6; y < KADE_V; y += r.int(5, 9)) {
      const bw = r.tus(10, 46) * (1 - (y - WATER4) / 260);
      warm += d`M${lx - bw / 2 + r.tus(-10, 10)} ${y}h${bw}v2.2h${-bw}z`;
    }
  }
  for (let i = 0; i < 140; i++) {
    const x = r.tus(0, B), y = r.tus(WATER4 + 8, KADE_V - 4), bw = r.tus(14, 70);
    koel += d`M${x} ${y}h${bw}v1.6h${-bw}z`;
  }
  t.pad({ f: '#ffc06a', o: .75 }, warm);
  t.pad({ f: '#8ea0c8', o: .32 }, koel);
  // kade vooraan: natte klinkers
  t.def('l4-kl', `<pattern id="l4-kl" width="64" height="30" patternUnits="userSpaceOnUse"><rect width="64" height="30" fill="#0f1117"/><path d="M3 2h26q3 0 3 3v8q0 3-3 3H3zM35 2h26q3 0 3 3v8q0 3-3 3H35zM-13 18h26q3 0 3 3v6q0 3-3 3h-26zM19 18h26q3 0 3 3v6q0 3-3 3H19zM51 18h26v12H51z" fill="#181b24"/><path d="M5 2.6h22M37 2.6h22M-11 18.6h22M21 18.6h22M53 18.6h22" stroke="#2f3546" stroke-width="1.4"/></pattern>`);
  t.vlak({ f: 'url(#l4-kl)' }, 0, KADE_V, B, H - KADE_V);
  t.vlak({ f: t.lin('l4-kv', [[0, '#000', 0], [1, '#000', .55]]) }, 0, KADE_V, B, H - KADE_V);
  // natte glans van de lantaarns op de klinkers
  for (const lx of LANT) t.ellips({ f: t.rad('l4-n', [[0, '#ffb760', .42], [1, '#ff9a40', 0]]) }, lx, 1135, 90, 70);
  t.pad({ f: '#59617a' }, d`M0 ${KADE_V - 6}h${B}v10H0z`);
  t.pad({ f: '#9aa6c2', o: .5 }, d`M0 ${KADE_V - 6}h${B}v2H0z`);
  t.pad({ f: '#0e1017' }, d`M0 ${KADE_V + 4}h${B}v6H0z`);
  // sloep aan de kade links, met zeil eroverheen
  t.pad({ f: '#1e2638' }, d`M196 1048q6-30 46-32h70q20 0 30-8h40q10 8 30 8h80q40 2 46 32z`);
  t.pad({ f: '#4f5c80', o: .7 }, d`M242 1016h70q20 0 30-8h40q10 8 30 8h80q22 1 34 12q-30-6-64-6h-76q-14 0-22-6h-34q-10 6-30 6h-80q-14 0-24 4q8-9 16-10z`);
  t.pad({ f: '#090b10' }, d`M140 1046h440q-12 32-62 38H204q-50-6-64-38z`);
  t.pad({ f: '#6b7899', o: .75 }, d`M140 1046h440v4H140z`);
  t.pad({ f: '#ffb35a', o: .45 }, d`M180 1076h340v3H180z`);
  // grote lantaarnpaal vooraan rechts (diepte)
  t.cirkel({ f: t.rad('l4-h', [[0, '#ffb15a', .28], [.4, '#ff9440', .1], [1, '#ff8a30', 0]]) }, 2245, 640, 520);
  t.cirkel({ f: t.rad('l4-k', [[0, '#fff4d2', .95], [.12, '#ffd690', .7], [.4, '#ffae55', .22], [1, '#ff9a40', 0]]) }, 2245, 640, 260);
  t.pad({ f: '#07080c' }, d`M2232 1200V700h26v500zM2222 700h46l-6-20h-34zM2210 596h70l-20-24h-30zM2241 572h8v-20h-8z`);
  t.pad({ f: '#ffeec2' }, d`M2216 598h58l-12 80h-34z`);
  t.pad({ f: '#07080c' }, d`M2243 598h4v80h-4zM2206 676h78v6h-78z`);
  t.pad({ f: '#5c6a8e', o: .6 }, d`M2232 1200V700h5v500z`);
  // meerpalen en een fiets tegen een paal (rechts, buiten het midden)
  let pl = '', plr = '';
  for (const bx of [640, 2420]) { pl += d`M${bx - 12} ${KADE_V + 30}v-46q12-10 24 0v46z`; plr += d`M${bx - 10} ${KADE_V - 14}q6-6 14-4v40h-6z`; }
  t.pad({ f: '#0b0d13' }, pl);
  t.pad({ f: '#4e5874', o: .7 }, plr);
  t.pad({ f: 'none', s: '#0b0d13', sw: 5, lc: 'round', lj: 'round' }, d`M1740 1096m-30 0a30 30 0 1 0 60 0a30 30 0 1 0-60 0M1850 1096m-30 0a30 30 0 1 0 60 0a30 30 0 1 0-60 0M1710 1096l42-46h60l38 46M1752 1050l42 46l18-46M1747 1040h16M1806 1050l-6-18h22`);
  t.pad({ f: 'none', s: '#6c7896', so: .6, sw: 1.6 }, d`M1712 1070a30 30 0 0 1 24-4M1822 1070a30 30 0 0 1 24-4M1754 1048h56`);
  return t;
}

function boog(cx, hw, top) {
  const ry = WATER4 - top, mid = top + ry * .5;
  return d`M${cx - hw} ${WATER4}V${mid}A${hw} ${ry * .5} 0 0 1 ${cx + hw} ${mid}V${WATER4}z`;
}

// ---------------------------------------------------------------- laag 5: regen en mist
function regen() {
  const t = new Tekening(B, H);
  const r = rng(71);
  const strepen = (n, bw, bh, len) => {
    let p = '';
    for (let i = 0; i < n; i++) { const x = r.tus(0, bw), y = r.tus(0, bh), l = r.tus(len * .6, len); p += d`M${x} ${y}l${-l * .16} ${l}`; }
    return p;
  };
  t.def('l5-a', `<pattern id="l5-a" width="173" height="241" patternUnits="userSpaceOnUse"><path d="${strepen(13, 173, 241, 34)}" stroke="#b8c6e6" stroke-opacity=".17" stroke-width="1.2" fill="none"/></pattern>`);
  t.def('l5-b', `<pattern id="l5-b" width="337" height="419" patternUnits="userSpaceOnUse"><path d="${strepen(7, 337, 419, 70)}" stroke="#d6def2" stroke-opacity=".16" stroke-width="1.8" fill="none" stroke-linecap="round"/></pattern>`);
  t.def('l5-c', `<pattern id="l5-c" width="211" height="283" patternUnits="userSpaceOnUse"><path d="${strepen(16, 211, 283, 50)}" stroke="#ffd08a" stroke-opacity=".75" stroke-width="1.8" fill="none" stroke-linecap="round"/></pattern>`);
  // lage mist over het water en bij de panden
  t.vlak({ f: t.lin('l5-m', [[0, '#8796b8', 0], [.45, '#8796b8', .16], [.75, '#9aa6c4', .1], [1, '#9aa6c4', 0]]) }, 0, 640, B, 420);
  t.vlak({ f: 'url(#l5-a)' }, 0, 0, B, H);
  t.vlak({ f: 'url(#l5-b)' }, 0, 0, B, H);
  // regen die oplicht bij de lantaarns
  let m = '';
  for (const lx of LANT) m += `<circle cx="${lx}" cy="${Math.round(dekY(lx) - 188)}" r="230" fill="url(#l5-rg)"/>`;
  t.rad('l5-rg', [[0, '#fff'], [1, '#fff', 0]]);
  t.def('l5-mk', `<mask id="l5-mk" maskUnits="userSpaceOnUse" x="0" y="0" width="${B}" height="${H}">${m}</mask>`);
  t.vlak({ f: 'url(#l5-c)', m: 'url(#l5-mk)' }, 0, 400, B, 700);
  return t;
}

const LAGEN = [['lucht', lucht], ['verte', verte], ['grachten', grachten], ['brug', brug], ['regen', regen]];

module.exports = { B, H, LAGEN, MAAN, LANT };
