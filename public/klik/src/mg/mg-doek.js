/* mg/mg-doek.js (M1-09, ontwerp 02 §4.4, advies 02-techniek/10 §3.5).
 *
 * Het canvas van een minigame met een begrensde resolutie:
 *   - getContext('2d', {alpha: false}); dpr = min(devicePixelRatio, 1,5), zuinige stand 1,0;
 *   - hooguit 1,0 miljoen pixels op een aanraakscherm en 1,3 miljoen op de computer;
 *   - trap omlaag 1,5 → 1,25 → 1,0 → 0,75 als p90 van de frametijd over 60 beelden boven 20 ms ligt, nooit omhoog tijdens
 *     een spel;
 *   - de maten komen uit een ResizeObserver; in invoer en tekenen wordt nooit layout gelezen;
 *   - lagen (achtergrond, gloed, vignet) worden één keer vooraf getekend (doek.laag) en daarna alleen geplakt.
 * Het spel tekent in spel-eenheden (doek {breed, hoog} uit MG.registreer); de schaal naar apparaatpixels zet dit bestand.
 *
 *   MG.maakDoek({veld, breed, hoog, telefoon, zuinig}) → doek
 *     doek.g             de 2D-context
 *     doek.begin()       transform voor dit beeld (spel-eenheden)
 *     doek.laag(naam, fn(g, breed, hoog))  een vooraf getekende laag (canvas); na doek.vast() telt een nieuwe laag als bijgebouwd
 *     doek.plek(cx, cy)  {x, y, deel} in spel-eenheden uit clientX/Y (rechthoek uit de ResizeObserver)
 *     doek.meet(p90)     doekstap omlaag als het moet; geeft true bij een stap
 *     doek.pixels()      {breed, hoog, dpr} van het canvas in apparaatpixels
 */
// tekst-check: uitzondering-bestand minteken css-waarde translate(-50%), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG = w.MG || {};
  const TRAP = [1.5, 1.25, 1.0, 0.75];
  MG.DOEK = { TRAP, MAX_TIK: 1.0e6, MAX_COMPUTER: 1.3e6, P90_MS: 20, VENSTER: 60 };

  function nieuwDoek(b, h) {
    if (typeof w.OffscreenCanvas === 'function') return new w.OffscreenCanvas(b, h);
    const c = w.document.createElement('canvas'); c.width = b; c.height = h; return c;
  }

  MG.maakDoek = function (o) {
    const veld = o.veld;
    const B = o.breed, H = o.hoog;
    const c = w.document.createElement('canvas');
    c.className = 'mg-doek';
    Object.assign(c.style, { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', display: 'block' });
    c.setAttribute('aria-hidden', 'true');
    veld.prepend(c);
    const g = c.getContext('2d', { alpha: false });
    const max = o.telefoon ? MG.DOEK.MAX_TIK : MG.DOEK.MAX_COMPUTER;
    const wens = o.zuinig ? 1.0 : Math.min(w.devicePixelRatio || 1, 1.5);
    let trede = TRAP.findIndex(x => x <= wens + 1e-9);
    if (trede < 0) trede = TRAP.length - 1;
    let css = { b: B, h: H }, rect = { left: 0, top: 0, width: B, height: H };
    let schaal = 1;                       // apparaatpixels per spel-eenheid
    let laagSchaal = 0;                   // schaal waarop de lagen zijn getekend (de hoogste van dit spel)
    const lagen = new Map();
    const doek = { canvas: c, g, breed: B, hoog: H, bijgebouwd: 0, lagenGemaakt: 0, stappen: 0, vastGezet: false };

    function zet() {
      const dpr = TRAP[trede];
      let pb = Math.round(css.b * dpr), ph = Math.round(css.h * dpr);
      if (pb * ph > max) { const f = Math.sqrt(max / (pb * ph)); pb = Math.floor(pb * f); ph = Math.floor(ph * f); }
      if (c.width !== pb) c.width = pb;
      if (c.height !== ph) c.height = ph;
      schaal = pb / B;
      doek.dpr = dpr;
    }
    let veldB = B, veldH = H;
    function maat(wb, wh) {
      veldB = wb; veldH = wh;
      const s = Math.max(0.01, Math.min(wb / B, wh / H));
      css = { b: Math.max(1, Math.round(B * s)), h: Math.max(1, Math.round(H * s)) };
      c.style.width = css.b + 'px';
      c.style.height = css.h + 'px';
      zet();
    }
    // eerste maat bij het openen (niet in invoer of tekenen), daarna de ResizeObserver
    const r0 = veld.getBoundingClientRect();
    maat(r0.width || B, r0.height || H);
    rect = c.getBoundingClientRect();
    let ro = null;
    if (typeof w.ResizeObserver === 'function') {
      ro = new w.ResizeObserver(lijst => {
        const cr = lijst[0].contentRect;
        maat(cr.width, cr.height);
        rect = c.getBoundingClientRect();
      });
      ro.observe(veld);
    }

    doek.begin = function () { g.setTransform(schaal, 0, 0, schaal, 0, 0); };
    doek.laag = function (naam, fn) {
      let l = lagen.get(naam);
      if (l) return l;
      if (doek.vastGezet) doek.bijgebouwd++;
      if (!laagSchaal) laagSchaal = schaal;
      l = nieuwDoek(Math.max(1, Math.round(B * laagSchaal)), Math.max(1, Math.round(H * laagSchaal)));
      const lg = l.getContext('2d');
      lg.setTransform(laagSchaal, 0, 0, laagSchaal, 0, 0);
      fn(lg, B, H);
      lagen.set(naam, l);
      doek.lagenGemaakt++;
      return l;
    };
    doek.vast = function () { doek.vastGezet = true; };
    // Een stuk van een laag plakken op hele apparaatpixels (A2-6 en A2-5): bron en doel worden afgerond op de pixels van
    // de laag en van het doek. Staan beide op dezelfde schaal (de gewone toestand), dan is het een kopie zonder
    // herbemonstering: scherper en drie tot vier keer goedkoper dan plakken op een halve pixel. Randen worden afgerond (niet
    // breedtes), zodat twee stukken die op spel-eenheden aansluiten ook op pixels aansluiten.
    //   doek.plak(laag, sx, sy, sb, sh, dx, dy[, db, dh])   alles in spel-eenheden; db, dh standaard sb, sh
    doek.plak = function (laag, sx, sy, sb, sh, dx, dy, db, dh) {
      if (db == null) db = sb;
      if (dh == null) dh = sh;
      const ls = laag.width / B;
      const bx = Math.round(sx * ls), by = Math.round(sy * ls), bb = Math.round((sx + sb) * ls) - bx, bh = Math.round((sy + sh) * ls) - by;
      const x0 = Math.round(dx * schaal), y0 = Math.round(dy * schaal), x1 = Math.round((dx + db) * schaal), y1 = Math.round((dy + dh) * schaal);
      if (bb <= 0 || bh <= 0 || x1 <= x0 || y1 <= y0) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(laag, bx, by, bb, bh, x0, y0, x1 - x0, y1 - y0);
      g.setTransform(schaal, 0, 0, schaal, 0, 0);
    };
    doek.plek = function (cx, cy) {
      const x = (cx - rect.left) / (rect.width || 1);
      const y = (cy - rect.top) / (rect.height || 1);
      return { x: x * B, y: y * H, deel: x };
    };
    doek.meet = function (p90) {
      if (p90 == null || p90 <= MG.DOEK.P90_MS || trede >= TRAP.length - 1) return false;
      trede++;
      doek.stappen++;
      zet();
      return true;
    };
    doek.pixels = () => ({ breed: c.width, hoog: c.height, dpr: TRAP[trede] });
    doek.veldMaat = () => ({ b: veldB, h: veldH });
    doek.cssSchaal = () => css.b / B;              // css-pixels per spel-eenheid (voor de maat van de sprites)
    doek.weg = function () {
      if (ro) ro.disconnect();
      for (const l of lagen.values()) { l.width = 1; l.height = 1; }
      lagen.clear();
      c.width = 1; c.height = 1;
      c.remove();
    };
    return doek;
  };
})(globalThis);
