/* Persoon: SVG-uitgang van de tekenlijst (M1-17, ontwerp 06 v2 §2.1, advies 06-02 §4.1).
 *
 * Persoon.naarSvg(lijst, {breedte, hoogte}) → SVG-tekst. Persoon.svg(spec, opties) = naarSvg(Persoon.lijst(spec, opties)).
 * Geen filter, mask of opacity op groepen; alleen knippaden, vullingen en lijnen. Ids volgen uit de sleutel (`lijst.pre`),
 * dus dezelfde persoon geeft altijd dezelfde tekst. Lijnen met `px` zijn schermpixels (`vector-effect: non-scaling-stroke`).
 * Dezelfde volgorde en dezelfde rekenregels als persoon-canvas.js: die twee moeten hetzelfde beeld geven.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const L = NODE ? require('./persoon-lijst.js') : (wortel.OW || {}).Persoon;
  if (!L || !L.lijst) throw new Error('persoon-svg: laad eerst persoon-lijst.js');

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const getal = (v) => Math.round(v * 1000) / 1000;

  function lijnAttr(it) {
    let a = ` fill="none" stroke="${it.c}" stroke-linecap="${it.cap === 'butt' ? 'butt' : 'round'}" stroke-linejoin="round"`;
    if (it.px != null) a += ` stroke-width="${getal(it.px)}" vector-effect="non-scaling-stroke"`;
    else a += ` stroke-width="${getal(it.w)}"`;
    if (it.a !== 1) a += ` stroke-opacity="${getal(it.a)}"`;
    if (it.dash) a += ` stroke-dasharray="${it.dash.join(' ')}"`;
    return a;
  }
  function klein(it, defs, nieuwId) {
    if (it.t === 'f') return it.a > 0 ? `<path d="${it.d}" fill="${it.c}"${it.a !== 1 ? ` fill-opacity="${getal(it.a)}"` : ''}/>` : '';
    if (it.t === 's') return it.a > 0 && (it.w > 0 || it.px > 0) ? `<path d="${it.d}"${lijnAttr(it)}/>` : '';
    if (it.t === 'eg') {
      const id = nieuwId();
      defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${it.c}" stop-opacity="${getal(it.a)}"/><stop offset="0.55" stop-color="${it.c}" stop-opacity="${getal(it.a * 0.55)}"/><stop offset="1" stop-color="${it.c}" stop-opacity="0"/></radialGradient>`);
      return `<ellipse cx="${it.cx}" cy="${it.cy}" rx="${it.rx}" ry="${it.ry}" fill="url(#${id})"/>`;
    }
    if (it.t === 'rg') {
      const id = nieuwId();
      defs.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${it.cx}" cy="${it.cy}" r="${it.r}"><stop offset="0" stop-color="${it.c}" stop-opacity="${getal(it.a)}"/><stop offset="1" stop-color="${it.c}" stop-opacity="0"/></radialGradient>`);
      const r = it.r;
      return `<path d="M${it.cx - r} ${it.cy - r}h${2 * r}v${2 * r}h${-2 * r}Z" fill="url(#${id})"/>`;
    }
    return '';
  }

  function naarSvg(lijst, opties) {
    const o = opties || {};
    const vb = lijst.vb, pre = lijst.pre;
    const breedte = o.breedte || Math.round(lijst.maat * vb[2] / vb[3]), hoogte = o.hoogte || lijst.maat;
    const pxE = 1 / Math.min(breedte / vb[2], hoogte / vb[3]);          // één schermpixel in eenheden
    let n = 0;
    const nieuwId = () => pre + (n++).toString(36);
    const defs = [];
    const [x1, y1, x2, y2] = lijst.verloop;
    const gl = pre + 'gl';
    defs.push(`<linearGradient id="${gl}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="#ffffff" stop-opacity="0.08"/><stop offset="0.45" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.12"/></linearGradient>`);
    let body = '';
    for (const it of lijst.items) {
      if (it.t !== 'v') { body += klein(it, defs, nieuwId); continue; }
      const id = nieuwId(), k = it.k;
      defs.push(`<path id="${id}" d="${it.d}"/><clipPath id="${id}k"><use href="#${id}"/></clipPath>`);
      let s = '';
      // tweede omtrek eronder, iets naar rechtsonder: de lijn is dikker aan de schaduwkant
      if (it.lo && it.lw) { const o = getal(it.lo * pxE); s += `<use href="#${id}" fill="${it.lc || k.l}" transform="translate(${o} ${getal(o * 0.8)})"/>`; }
      s += `<g clip-path="url(#${id}k)">`;
      // 1 lichttint, 2 basis verschoven naar rechtsonder, 3 schaduwband, 4 randlicht, 5 verloop, 6 details
      if (it.hx || it.hy) s += `<use href="#${id}" fill="${k.h}"/><use href="#${id}" fill="${k.b}" transform="translate(${it.hx} ${it.hy})"/>`;
      else s += `<use href="#${id}" fill="${k.b}"/>`;
      if (it.wr && k.w) s += `<path d="${it.d}${L.verschuif(it.d, it.wr, it.wr * 0.35)}" fill="${k.w}" fill-rule="evenodd"/>`;
      if (it.sx || it.sy) s += `<path d="${it.d}${L.verschuif(it.d, -it.sx, -it.sy)}" fill="${k.s}" fill-rule="evenodd"/>`;
      if (it.rw) s += `<path d="${it.d}${L.verschuif(it.d, -it.rw, -it.rw * 0.2)}" fill="${k.r}" fill-rule="evenodd"/>`;
      if (it.gl) s += `<use href="#${id}" fill="url(#${gl})"/>`;
      if (it.in) for (const x of it.in) s += klein(x, defs, nieuwId);
      s += '</g>';
      if (it.lw) {
        // als pad, niet als <use>: vector-effect werkt alleen betrouwbaar op het element zelf
        s += `<path d="${it.lijnD != null ? it.lijnD : it.d}" fill="none" stroke="${it.lc || k.l}" stroke-width="${getal(it.lw)}" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`;
      }
      body += s;
    }
    const titel = o.titel ? `<title>${esc(o.titel)}</title>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${breedte}" height="${hoogte}" role="img"${o.titel ? '' : ' aria-hidden="true"'}>${titel}<defs>${defs.join('')}</defs>${body}</svg>`;
  }

  function svg(spec, opties) { return naarSvg(L.lijst(spec, opties), opties); }

  const uit = { naarSvg, svg };
  if (NODE) module.exports = uit;
  else Object.assign(wortel.OW.Persoon, uit);
}(typeof globalThis !== 'undefined' ? globalThis : this));
