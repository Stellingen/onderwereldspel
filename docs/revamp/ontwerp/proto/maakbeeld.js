// Maakt proto/beeld.svg: kledingstukken en grachtengevels. Gebruik: node maakbeeld.js beeld.svg
const fs = require('fs');
const OUT = process.argv[2];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Het personage komt uit persoon.js (ontwerp 06); hier alleen kleding en gevels.
const pop = '';

// ---------- kledingstukken (48x48) ----------
const kl = {
  'k-jas': `<path d="M14 9 L20 7 L24 18 L28 7 L34 9 L40 14 L38 40 L10 40 L8 14 Z" fill="#2C3D4F"/><path d="M20 7 L24 18 L21 22 L17 12 Z" fill="#40576D"/><path d="M28 7 L24 18 L27 22 L31 12 Z" fill="#1E2B39"/><path d="M24 18 V40" stroke="#141D27" stroke-width="1.2"/><path d="M8 14 L5 34 L10 35 L12 20" fill="#22303F"/><path d="M40 14 L43 34 L38 35 L36 20" fill="#1A2633"/><path d="M11 16 C12 24 12 32 12 39" stroke="#6E8AA5" stroke-width="1" fill="none" opacity=".5"/>`,
  'k-hemd': `<path d="M15 9 L21 7 L24 12 L27 7 L33 9 L41 15 L37 21 L34 19 L34 41 L14 41 L14 19 L11 21 L7 15 Z" fill="#ECE7DC"/><path d="M21 7 L24 12 L22 15 L19 10 Z M27 7 L24 12 L26 15 L29 10Z" fill="#fff"/><path d="M24 12 V41" stroke="#C8C1B3" stroke-width="1"/><circle cx="25.5" cy="20" r=".9" fill="#A79F90"/><circle cx="25.5" cy="27" r=".9" fill="#A79F90"/><circle cx="25.5" cy="34" r=".9" fill="#A79F90"/><path d="M30 19 L34 19 L34 41 L30 41 Z" fill="#000" opacity=".08"/>`,
  'k-broek': `<path d="M14 6 L34 6 L36 42 L27 42 L24 16 L21 42 L12 42 Z" fill="#34383F"/><path d="M14 6 L34 6 L34 10 L14 10 Z" fill="#23262B"/><path d="M18 14 L17 40 M30 14 L31 40" stroke="#1B1D22" stroke-width="1" opacity=".7"/><path d="M27 42 L24 16 L36 42 Z" fill="#000" opacity=".12"/>`,
  'k-schoen': `<path d="M8 28 L8 20 L20 19 C24 24 30 26 38 27 C42 28 43 31 43 34 L8 34 Z" fill="#6B4430"/><path d="M8 34 L43 34 L43 37 L8 37 Z" fill="#2A1A10"/><path d="M12 22 C18 22 22 25 26 27" stroke="#C08A5E" stroke-width="1.5" fill="none" opacity=".6" stroke-linecap="round"/><path d="M20 19 L22 25 M24 21 L26 26" stroke="#3B2416" stroke-width="1"/>`,
  'k-pet': `<path d="M10 27 C10 15 17 10 25 10 C33 10 39 15 39 27 Z" fill="#2B2F36"/><path d="M8 27 L42 27 C40 31 34 32 26 31 L8 30 Z" fill="#1B1E23"/><path d="M15 16 C19 13 25 12 30 13" stroke="#5B6472" stroke-width="1.5" fill="none" stroke-linecap="round"/><circle cx="25" cy="10.5" r="1.6" fill="#1B1E23"/>`,
  'k-bril': `<path d="M6 21 L42 21" stroke="#B88A2E" stroke-width="1.6"/><path d="M8 21 C8 30 21 31 21 22 Z" fill="#20262C"/><path d="M27 22 C27 31 40 30 40 21 Z" fill="#20262C"/><path d="M11 23 C12 25 14 26 16 26" stroke="#7FA6C0" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/><path d="M30 23 C31 25 33 26 35 26" stroke="#7FA6C0" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/>`,
  'k-horloge': `<rect x="18" y="5" width="12" height="38" rx="3" fill="#8F959C"/><circle cx="24" cy="24" r="10" fill="#C9CED3"/><circle cx="24" cy="24" r="7.6" fill="#13202A"/><path d="M24 24 V19 M24 24 L27.5 25.5" stroke="#E9B949" stroke-width="1.4" stroke-linecap="round"/><path d="M17 19 C18 16 20 15 22 14.5" stroke="#fff" stroke-width="1.2" fill="none" opacity=".6"/>`,
  'k-ketting': `<path d="M12 8 C12 26 18 34 24 34 C30 34 36 26 36 8" stroke="#E9B949" stroke-width="3" fill="none" stroke-dasharray="3 1.6"/><path d="M21 34 L24 41 L27 34 Z" fill="#F6D27A"/><path d="M13 10 C13 22 16 28 20 31" stroke="#FFF2C4" stroke-width="1" fill="none" opacity=".7"/>`,
  'k-handschoen': `<path d="M14 42 L14 24 L12 14 C12 12 15 11 16 13 L18 21 L18 9 C18 7 21 7 21 9 L22 20 L23 7 C23 5 26 5 26 7 L26 20 L28 9 C28 7 31 7 31 9 L30 22 L33 17 C34 15 37 16 36 18 L32 30 L32 42 Z" fill="#1F1A17"/><path d="M15 26 C17 24 19 23 20 21" stroke="#5E4F45" stroke-width="1.2" fill="none" opacity=".8"/>`,
  'k-ring': `<ellipse cx="24" cy="28" rx="12" ry="9" fill="none" stroke="#C7CCD1" stroke-width="4"/><path d="M18 20 L24 12 L30 20 Z" fill="#2B2B33"/><path d="M21 18 L24 14 L25 18 Z" fill="#6E6E7E"/>`,
};

// ---------- grachtengevels ----------
const W = 1200, H = 330, kade = 262;
const steen = ['#6A3E33', '#5A3B33', '#4B3C38', '#3F4B55', '#7A4A36', '#33463F', '#5E4237', '#4E3A40', '#6F4C3B', '#394552'];
let x = -20, gevels = '', water = '';
const vormen = ['trap', 'hals', 'tuit', 'lijst', 'trap', 'hals', 'lijst', 'tuit', 'trap', 'hals', 'lijst'];
let n = 0;
while (x < W + 20) {
  const b = 84 + Math.round(rnd() * 46), h = 150 + Math.round(rnd() * 80), top = kade - h, c = steen[n % steen.length], vorm = vormen[n % vormen.length];
  const x2 = x + b, mid = x + b / 2;
  let g = '';
  // gevelvorm
  if (vorm === 'trap') {
    const s = b / 8, st = 14;
    g += `<path d="M${x} ${kade} V${top} H${x + s} V${top - st} H${x + 2 * s} V${top - 2 * st} H${x + 3 * s} V${top - 3 * st} H${x2 - 3 * s} V${top - 2 * st} H${x2 - 2 * s} V${top - st} H${x2 - s} V${top} H${x2} V${kade} Z" fill="${c}"/>`;
  } else if (vorm === 'hals') {
    g += `<path d="M${x} ${kade} V${top} C${x + b * .12} ${top} ${x + b * .3} ${top - 6} ${x + b * .3} ${top - 18} V${top - 44} C${x + b * .3} ${top - 54} ${x2 - b * .3} ${top - 54} ${x2 - b * .3} ${top - 44} V${top - 18} C${x2 - b * .3} ${top - 6} ${x2 - b * .12} ${top} ${x2} ${top} V${kade} Z" fill="${c}"/>`;
    g += `<path d="M${x + b * .3} ${top - 44} C${x + b * .3} ${top - 54} ${x2 - b * .3} ${top - 54} ${x2 - b * .3} ${top - 44}" stroke="#D8D0C0" stroke-width="3" fill="none" opacity=".55"/>`;
  } else if (vorm === 'tuit') {
    g += `<path d="M${x} ${kade} V${top} L${mid - 10} ${top - 46} H${mid + 10} L${x2} ${top} V${kade} Z" fill="${c}"/>`;
  } else {
    g += `<rect x="${x}" y="${top - 10}" width="${b}" height="${h + 10}" fill="${c}"/><rect x="${x - 3}" y="${top - 16}" width="${b + 6}" height="8" fill="#D8D0C0" opacity=".55"/>`;
  }
  // licht van links, schaduw rechts
  g += `<rect x="${x}" y="${top - 60}" width="${b}" height="${h + 60}" fill="url(#g-gevel-licht)" style="mix-blend-mode:soft-light"/>`;
  g += `<rect x="${x2 - 6}" y="${top}" width="6" height="${h}" fill="#000" opacity=".22"/>`;
  // hijsbalk
  g += `<rect x="${mid - 2}" y="${top - (vorm === 'lijst' ? 10 : vorm === 'trap' ? 40 : 30)}" width="4" height="12" fill="#1A1412"/>`;
  // ramen
  const kol = b > 110 ? 3 : 2, rijen = Math.floor((h - 46) / 42), rb = 15, rh = 24, gap = (b - kol * rb) / (kol + 1);
  for (let r = 0; r < rijen; r++) for (let k = 0; k < kol; k++) {
    const wx = x + gap + k * (rb + gap), wy = top + 16 + r * 42;
    const aan = rnd() < .42;
    g += `<rect x="${wx - 2}" y="${wy - 2}" width="${rb + 4}" height="${rh + 4}" rx="1.5" fill="#E9E2D2" opacity=".5"/>`;
    g += `<rect x="${wx}" y="${wy}" width="${rb}" height="${rh}" fill="${aan ? 'url(#g-raam)' : '#17202A'}"/>`;
    g += `<path d="M${wx} ${wy + rh / 2} H${wx + rb} M${wx + rb / 2} ${wy} V${wy + rh}" stroke="#E9E2D2" stroke-width="1" opacity=".45"/>`;
    if (aan) water += `<rect x="${wx}" y="${kade + 10 + (kade - wy) * .16}" width="${rb}" height="${4 + rnd() * 5}" rx="2" fill="#F4C86A" opacity="${.12 + rnd() * .18}"/>`;
  }
  // deur met trapje (groen geverfd)
  const dx = mid - 9;
  g += `<rect x="${dx}" y="${kade - 30}" width="18" height="30" rx="1" fill="#244F42"/><rect x="${dx}" y="${kade - 30}" width="18" height="8" fill="#F4C86A" opacity=".55"/><rect x="${dx - 5}" y="${kade - 4}" width="28" height="4" fill="#2A2E31"/>`;
  gevels += `<g>${g}</g>`;
  x = x2 + 2; n++;
}
// lantaarns en bomen
let voor = '';
for (const lx of [150, 520, 890]) {
  voor += `<circle cx="${lx}" cy="${kade - 62}" r="38" fill="url(#g-gloed)"/>`;
  voor += `<path d="M${lx} ${kade} V${kade - 58}" stroke="#121A1F" stroke-width="3"/><path d="M${lx - 6} ${kade - 58} h12 l-2 -10 h-8 z" fill="#121A1F"/><rect x="${lx - 4}" y="${kade - 66}" width="8" height="7" fill="#FFD98A"/>`;
}
for (const bx of [330, 720, 1080]) {
  voor += `<path d="M${bx} ${kade} V${kade - 40}" stroke="#1A1512" stroke-width="5"/>`;
  voor += `<ellipse cx="${bx}" cy="${kade - 70}" rx="44" ry="40" fill="#1E3A2F"/><ellipse cx="${bx - 12}" cy="${kade - 82}" rx="26" ry="22" fill="#2B5040" opacity=".9"/><ellipse cx="${bx + 18}" cy="${kade - 60}" rx="24" ry="20" fill="#16302A"/>`;
}
// fiets
voor += `<g transform="translate(600 ${kade - 22})" stroke="#0F1519" stroke-width="2.2" fill="none"><circle cx="0" cy="14" r="8"/><circle cx="30" cy="14" r="8"/><path d="M0 14 L10 0 L24 0 L30 14 M10 0 L15 14 L24 0 M8 -4 H14 M24 0 V-5 H28"/></g>`;

const gevelsSym = `<symbol id="gevels" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">
<rect width="${W}" height="${H}" fill="url(#g-lucht)"/>
<circle cx="980" cy="70" r="22" fill="var(--maan,#F3E7C8)" opacity=".9"/>
${Array.from({ length: 28 }, () => `<circle cx="${Math.round(rnd() * W)}" cy="${Math.round(rnd() * 120)}" r="${(rnd() * 1.1 + .4).toFixed(1)}" fill="#fff" opacity="${(.25 + rnd() * .5).toFixed(2)}" class="ster"/>`).join('')}
${gevels}
<rect x="0" y="${kade}" width="${W}" height="${H - kade}" fill="url(#g-water)"/>
${water}
<rect x="0" y="${kade}" width="${W}" height="7" fill="#2A3034"/><rect x="0" y="${kade}" width="${W}" height="2" fill="#5A6268" opacity=".6"/>
${voor}
</symbol>`;

const defsG = `
<linearGradient id="g-lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--lucht-1,#0F1A2C)"/><stop offset=".55" style="stop-color:var(--lucht-2,#28304E)"/><stop offset="1" style="stop-color:var(--lucht-3,#5B4459)"/></linearGradient>
<linearGradient id="g-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B2A33"/><stop offset="1" stop-color="#0C1419"/></linearGradient>
<linearGradient id="g-raam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE3A0"/><stop offset="1" stop-color="#E7A94A"/></linearGradient>
<linearGradient id="g-gevel-licht" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
<radialGradient id="g-gloed"><stop offset="0" stop-color="#FFD98A" stop-opacity=".45"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>`;

const syms = Object.entries(kl).map(([k, v]) => `<symbol id="${k}" viewBox="0 0 48 48">${v}</symbol>`).join('\n');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0" aria-hidden="true">
<!-- Gemaakt door maakbeeld.js. In het echte spel komt het personage uit persoon.js (persoonSvg). -->
<defs>${pop}${defsG}</defs>
${syms}
${gevelsSym}
</svg>`;
fs.writeFileSync(OUT, svg);
console.log('beeld.svg', svg.length, 'tekens,', n, 'gevels');
