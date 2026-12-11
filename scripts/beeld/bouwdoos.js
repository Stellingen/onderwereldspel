'use strict';
// Bouwdoos voor de sfeerbeelden van de site (M5-04).
// Kleine hulpjes om SVG in code te tekenen: getallen afronden, paden met dezelfde stijl samenvoegen (minder elementen),
// verlopen, een herhaalbare toevalsreeks en een optimalisatiestap die de uitvoer klein maakt.

// --- getallen ---------------------------------------------------------------
let P = 10;
function precisie(dec) { P = Math.pow(10, dec); }
// voor opacity, offsets en verhoudingen: altijd twee decimalen
function k(n) { let s = (Math.round(n * 100) / 100).toString(); if (s === '-0') s = '0'; return s.replace(/^(-?)0\./, '$1.'); }
function g(n) {
  // standaard één decimaal (precisie(0): hele getallen), zonder voorloopnul en zonder overbodige nul
  let s = (Math.round(n * P) / P).toString();
  if (s === '-0') s = '0';
  return s.replace(/^(-?)0\./, '$1.');
}

// tagged template: d`M${x} ${y}` rondt alle ingevoegde getallen af
function d(strs, ...vals) {
  let s = strs[0];
  for (let i = 0; i < vals.length; i++) s += (typeof vals[i] === 'number' ? g(vals[i]) : vals[i]) + strs[i + 1];
  return s;
}

// --- toeval dat elke keer hetzelfde is -------------------------------------
function rng(zaad) {
  let a = zaad >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.tus = (a1, b1) => a1 + f() * (b1 - a1);
  f.int = (a1, b1) => Math.floor(f.tus(a1, b1 + 1));
  f.kies = (lijst) => lijst[Math.floor(f() * lijst.length)];
  return f;
}

// --- kleur -----------------------------------------------------------------
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
function rgb2hex(c) { return '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function meng(a, b, t) { const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v, i) => v + (y[i] - v) * t)); }

// --- tekening: verzamelt elementen, voegt opeenvolgende paden met dezelfde stijl samen ---
class Tekening {
  constructor(b, h) { this.b = b; this.h = h; this.defs = []; this.el = []; this.ids = new Set(); }
  def(id, s) { if (!this.ids.has(id)) { this.ids.add(id); this.defs.push(s); } return `url(#${id})`; }
  // lineair verloop; stops: [[offset, kleur, opacity?], ...]; richting: x1,y1,x2,y2 (0..1) of userSpace
  lin(id, stops, r = [0, 0, 0, 1], user = false) {
    const [x1, y1, x2, y2] = r;
    const at = user ? ` gradientUnits="userSpaceOnUse" x1="${g(x1)}" y1="${g(y1)}" x2="${g(x2)}" y2="${g(y2)}"` :
      (x1 === 0 && y1 === 0 && x2 === 0 && y2 === 1 ? ' x2="0" y2="1"' : ` x1="${k(x1)}" y1="${k(y1)}" x2="${k(x2)}" y2="${k(y2)}"`);
    return this.def(id, `<linearGradient id="${id}"${at}>${stopStr(stops)}</linearGradient>`);
  }
  rad(id, stops, opt = {}) {
    let at = '';
    if (opt.user) at = ` gradientUnits="userSpaceOnUse" cx="${g(opt.cx)}" cy="${g(opt.cy)}" r="${g(opt.r)}"`;
    else { if (opt.cx != null) at += ` cx="${k(opt.cx)}"`; if (opt.cy != null) at += ` cy="${k(opt.cy)}"`; if (opt.r != null) at += ` r="${k(opt.r)}"`; }
    if (opt.fx != null) at += ` fx="${k(opt.fx)}" fy="${k(opt.fy)}"`;
    if (opt.t) at += ` gradientTransform="${opt.t}"`;
    return this.def(id, `<radialGradient id="${id}"${at}>${stopStr(stops)}</radialGradient>`);
  }
  // pad met stijl als object {f, o, s, sw, fl, ...}; opeenvolgende paden met gelijke stijl worden één element
  pad(stijl, dd) {
    if (!dd) return;
    const key = attrs(stijl);
    const last = this.el[this.el.length - 1];
    if (last && last.t === 'p' && last.key === key) last.d += dd;
    else this.el.push({ t: 'p', key, d: dd });
  }
  ruw(s) { this.el.push({ t: 'r', s }); }
  rect(stijl, x, y, w, h) { this.pad(stijl, d`M${x} ${y}h${w}v${h}h${-w}z`); }
  // ellips als pad (zodat ze samengevoegd kunnen worden)
  ell(stijl, cx, cy, rx, ry = rx) { this.pad(stijl, ellD(cx, cy, rx, ry)); }
  // los element (cirkel, rect) met verloop: altijd apart
  cirkel(stijl, cx, cy, r) { this.ruw(`<circle cx="${g(cx)}" cy="${g(cy)}" r="${g(r)}"${attrs(stijl)}/>`); }
  ellips(stijl, cx, cy, rx, ry) { this.ruw(`<ellipse cx="${g(cx)}" cy="${g(cy)}" rx="${g(rx)}" ry="${g(ry)}"${attrs(stijl)}/>`); }
  vlak(stijl, x, y, w, h) { this.ruw(`<rect${x ? ` x="${g(x)}"` : ''}${y ? ` y="${g(y)}"` : ''} width="${g(w)}" height="${g(h)}"${attrs(stijl)}/>`); }
  open(attr) { this.ruw(`<g${attrs(attr)}>`); }
  sluit() { this.ruw('</g>'); }
  inhoud() { return this.el.map((e) => (e.t === 'p' ? `<path${e.key} d="${e.d}"/>` : e.s)).join(''); }
  svg(extra = '') {
    const body = this.inhoud();
    return optimaliseer(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.b} ${this.h}"${extra}>` +
      (this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '') + body + '</svg>');
  }
}

function ellD(cx, cy, rx, ry) { return d`M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`; }

const AFK = { f: 'fill', o: 'opacity', fo: 'fill-opacity', s: 'stroke', sw: 'stroke-width', so: 'stroke-opacity', lc: 'stroke-linecap', lj: 'stroke-linejoin', fl: 'filter', m: 'mask', t: 'transform', cp: 'clip-path', fr: 'fill-rule', id: 'id', mb: 'mix-blend-mode' };
const k2 = (n) => k(n);
function attrs(st) {
  if (!st) return '';
  let s = '';
  for (const k of Object.keys(st)) {
    const v = st[k];
    if (v == null) continue;
    if (k === 'mb') { s += ` style="mix-blend-mode:${v}"`; continue; }
    s += ` ${AFK[k] || k}="${typeof v === 'number' ? (k === 'sw' ? g(v) : k2(v)) : v}"`;
  }
  return s;
}
function stopStr(stops) {
  return stops.map(([o, c, op]) => `<stop offset="${(Math.round(o * 1000) / 1000).toString().replace(/^0\./, '.')}" stop-color="${c}"${op != null && op !== 1 ? ` stop-opacity="${k(op)}"` : ''}/>`).join('');
}

// --- optimalisatie ---------------------------------------------------------
// Veilig voor onze eigen uitvoer: korte kleuren, spaties weg in paden, geen witruimte tussen tags.
function optimaliseer(svg) {
  let s = svg.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ');
  // #aabbcc -> #abc
  s = s.replace(/#([0-9a-fA-F])\1([0-9a-fA-F])\2([0-9a-fA-F])\3(?![0-9a-fA-F])/g, '#$1$2$3');
  s = s.replace(/#[0-9A-F]{3,6}\b/g, (m) => m.toLowerCase());
  // paden: spatie voor een min of na een letter weg
  s = s.replace(/ d="([^"]*)"/g, (m, p) => ' d="' + p
    .replace(/\s*([a-zA-Z])\s*/g, '$1')
    .replace(/ -/g, '-')
    .replace(/(\.\d+) (\.)/g, '$1$2')
    .trim() + '"');
  return s;
}

function aantalElementen(svg) { return (svg.match(/<[a-zA-Z][^>]*>/g) || []).length; }

module.exports = { precisie, k, g, d, rng, meng, hex2rgb, rgb2hex, Tekening, ellD, optimaliseer, aantalElementen, attrs };
