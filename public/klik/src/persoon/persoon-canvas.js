/* Persoon: canvasuitgang van de tekenlijst (M1-17, ontwerp 06 v2 §2.1, advies 06-02 §4.1 "canvas-vertaling").
 *
 * Persoon.naarCanvas(ctx, lijst, {x, y, breedte, hoogte, dpr}) tekent de lijst op een 2D-context (ook OffscreenCanvas in
 * een worker: alleen Path2D, geen DOM). Persoon.teken(ctx, spec, opties) = naarCanvas(ctx, Persoon.lijst(spec, opties)).
 * Zelfde volgorde en rekenregels als persoon-svg.js. Path2D-objecten worden per padtekst bewaard (begrensd), zodat een
 * tweede tekening van dezelfde persoon de paden niet opnieuw leest.
 */
(function (wortel) {
  'use strict';
  const L = (wortel.OW || {}).Persoon;
  if (!L || !L.lijst) throw new Error('persoon-canvas: laad eerst persoon-lijst.js');

  const PADEN = new Map(), MAX_PADEN = 4000;
  function p2d(d) {
    let p = PADEN.get(d);
    if (!p) {
      if (PADEN.size >= MAX_PADEN) PADEN.clear();
      p = new Path2D(d); PADEN.set(d, p);
    }
    return p;
  }
  const RGB = new Map();
  function rgba(hex, a) {
    let c = RGB.get(hex);
    if (!c) { const n = parseInt(hex.slice(1), 16); c = (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255); RGB.set(hex, c); }
    return 'rgba(' + c + ',' + a + ')';
  }

  function klein(ctx, it, pxNaarE) {
    if (it.t === 'f') {
      if (!(it.a > 0)) return;
      ctx.globalAlpha = it.a; ctx.fillStyle = it.c; ctx.fill(p2d(it.d)); ctx.globalAlpha = 1;
    } else if (it.t === 's') {
      if (!(it.a > 0) || !((it.w || 0) > 0 || (it.px || 0) > 0)) return;
      ctx.globalAlpha = it.a; ctx.strokeStyle = it.c;
      ctx.lineWidth = it.px != null ? it.px * pxNaarE : it.w;
      ctx.lineCap = it.cap === 'butt' ? 'butt' : 'round'; ctx.lineJoin = 'round';
      if (it.dash) ctx.setLineDash(it.dash);
      ctx.stroke(p2d(it.d));
      if (it.dash) ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    } else if (it.t === 'eg') {
      // zacht ovaal (grondschaduw): rond verloop, platgedrukt
      ctx.save(); ctx.translate(it.cx, it.cy); ctx.scale(1, it.ry / it.rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, it.rx);
      g.addColorStop(0, rgba(it.c, it.a)); g.addColorStop(0.55, rgba(it.c, it.a * 0.55)); g.addColorStop(1, rgba(it.c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, it.rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    } else if (it.t === 'rg') {
      const g = ctx.createRadialGradient(it.cx, it.cy, 0, it.cx, it.cy, it.r);
      g.addColorStop(0, rgba(it.c, it.a)); g.addColorStop(1, rgba(it.c, 0));
      ctx.fillStyle = g; ctx.fillRect(it.cx - it.r, it.cy - it.r, it.r * 2, it.r * 2);
    }
  }

  function naarCanvas(ctx, lijst, opties) {
    const o = opties || {};
    const vb = lijst.vb, dpr = o.dpr || 1;
    const hoogte = (o.hoogte || lijst.maat), breedte = o.breedte || hoogte * vb[2] / vb[3];
    // gelijke schaal en gecentreerd, net als de viewBox van de SVG (preserveAspectRatio xMidYMid meet)
    const sch = Math.min(breedte / vb[2], hoogte / vb[3]), sx = sch * dpr, sy = sx;
    const ox = ((o.x || 0) + (breedte - vb[2] * sch) / 2) * dpr, oy = ((o.y || 0) + (hoogte - vb[3] * sch) / 2) * dpr;
    const pxNaarE = dpr / sy;                     // één schermpixel in eenheden
    ctx.save();
    ctx.setTransform(sx, 0, 0, sy, ox - vb[0] * sx, oy - vb[1] * sy);
    const [x1, y1, x2, y2] = lijst.verloop;
    const gl = ctx.createLinearGradient(x1, y1, x2, y2);
    gl.addColorStop(0, 'rgba(255,255,255,0.08)'); gl.addColorStop(0.45, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,0,0,0.12)');
    for (const it of lijst.items) {
      if (it.t !== 'v') { klein(ctx, it, pxNaarE); continue; }
      const k = it.k, p = p2d(it.d);
      if (lijst.snel) {
        // snel (sprites tot 200 px): vlak en omtrek zonder knippad; het licht komt in één verloop over het hele beeld
        ctx.fillStyle = k.b; ctx.fill(p);
        if (it.lw) { ctx.strokeStyle = it.lc || k.l; ctx.lineWidth = it.lw * pxNaarE; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(it.lijnD != null ? p2d(it.lijnD) : p); }
        continue;
      }
      if (it.lo && it.lw) {
        // tweede omtrek eronder, iets naar rechtsonder: de lijn is dikker aan de schaduwkant
        const o = it.lo * pxNaarE;
        ctx.translate(o, o * 0.8); ctx.fillStyle = it.lc || k.l; ctx.fill(p); ctx.translate(-o, -o * 0.8);
      }
      ctx.save();
      ctx.clip(p);
      if (it.hx || it.hy) {
        ctx.fillStyle = k.w || k.h; ctx.fill(p);          // lichtband links en boven: warm randlicht
        ctx.translate(it.hx, it.hy); ctx.fillStyle = k.b; ctx.fill(p); ctx.translate(-it.hx, -it.hy);
      } else { ctx.fillStyle = k.b; ctx.fill(p); }
      if (it.sx || it.sy) { ctx.fillStyle = k.s; ctx.fill(p2d(it.d + L.verschuif(it.d, -it.sx, -it.sy)), 'evenodd'); }
      if (it.rw) { ctx.fillStyle = k.r; ctx.fill(p2d(it.d + L.verschuif(it.d, -it.rw, -it.rw * 0.2)), 'evenodd'); }
      if (it.gl) { ctx.fillStyle = gl; ctx.fill(p); }
      if (it.in) for (const x of it.in) klein(ctx, x, pxNaarE);
      ctx.restore();
      if (it.lw) {
        ctx.strokeStyle = it.lc || k.l; ctx.lineWidth = it.lw * pxNaarE; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.stroke(it.lijnD != null ? p2d(it.lijnD) : p);
      }
    }
    ctx.restore();
  }

  function teken(ctx, spec, opties) { const l = L.lijst(spec, opties); naarCanvas(ctx, l, opties); return l; }

  Object.assign(wortel.OW.Persoon, { naarCanvas, teken });
}(typeof globalThis !== 'undefined' ? globalThis : this));
