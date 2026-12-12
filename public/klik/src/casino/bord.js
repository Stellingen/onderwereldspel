/* casino/bord.js (M4-03, ontwerp 07 v2 §10, advies 07-casino/08 §3.1, §3.2 en §3.6): tekenen op één canvas per speelveld.
 *
 *   const b = OW.casino.bord(canvas, { breed, hoog, update(klok, b) → beweegt?, teken(ctx, b), stap(klok) })
 *     breed, hoog       css-maat van het doek (px); b.maat(breed, hoog) past hem aan
 *     update(klok)      posities uit de spelklok (ms, vaste stappen van 1/120 s plus de rest); true = er beweegt nog iets
 *     stap(klok)        gebeurtenissen in vaste volgorde, één keer per klokstap (landen, geluid plannen)
 *     teken(ctx, b)     tekent alleen wat beweegt; b.basis is het stilstaande deel (een eigen doek buiten de DOM)
 *   b.start()           lus aan (rAF) tot update geen beweging meer meldt; daarna 0 rAF-aanroepen
 *   b.tempo             1, 1,8 of 2,9 (tijd loopt sneller, posities blijven uit de klok)
 *   b.dpr, b.px(n)      apparaatpixels: min(devicePixelRatio, 1,5) op aanraakschermen, 2 op de computer, doek ≤ 0,5 MP
 *                       op een telefoon en ≤ 1,3 MP op de computer
 *   b.doek(breed, hoog) een doek buiten de DOM (OffscreenCanvas, anders canvas) op apparaatpixels: voor atlas en sprites
 *   b.label(tekst, stijl) een klein doek met tekst uit een LRU-cache van 64 (één fillText per nieuw label)
 *   b.meet              {frames, lang, p90, dpr1}: is p90 van de frametijd in de eerste twee rondes boven 20 ms, dan één
 *                       keer naar DPR 1 (b.opMaatWissel krijgt een seintje om opnieuw te bakken); nooit terug
 *   b.stop(), b.weg()
 * Een verborgen tabblad: de lus stopt; b.naarEind() laat de eigenaar meteen de eindstand zetten.
 * Testmodus: window.__bordMeet (als die bestaat) krijgt per frame {ms, js} en bij elke gebeurtenis een regel.
 * Geen vervaging en geen intervalklok: alles vooraf getekend, per frame alleen drawImage.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  const STAP = 1000 / 120;
  let meetCtx = null;

  const aanraak = () => !!(w.matchMedia && w.matchMedia('(pointer: coarse)').matches);

  function nieuwDoek(b, h) {
    if (typeof w.OffscreenCanvas === 'function') return new w.OffscreenCanvas(Math.max(1, b), Math.max(1, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, b); c.height = Math.max(1, h);
    return c;
  }

  function bord(canvas, o) {
    const b = { canvas, tempo: 1, meet: { frames: 0, lang: 0, tijden: [], p90: 0, dpr1: false, rondes: 0 }, beweegt: false };
    let ctx = null, raf = 0, vorige = 0, acc = 0, klok = 0, laatsteVerborgen = false;
    const labels = new Map();

    function kiesDpr(breed, hoog) {
      let d = Math.min(w.devicePixelRatio || 1, aanraak() ? 1.5 : 2);
      if (o.maxDpr) d = Math.min(d, o.maxDpr);       // een spel kan de interne resolutie begrenzen (Rad, Hoogvlieger: 1,5)
      if (b.meet.dpr1) d = 1;
      const max = aanraak() ? 0.5e6 : 1.3e6;
      while (d > 1 && breed * hoog * d * d > max) d -= 0.25;
      return Math.max(1, d);
    }
    b.maat = function (breed, hoog) {
      b.breed = breed; b.hoog = hoog;
      b.dpr = kiesDpr(breed, hoog);
      const pw = Math.round(breed * b.dpr), ph = Math.round(hoog * b.dpr);
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
      // de browser schaalt niet: css-maat precies doek / dpr
      canvas.style.width = (pw / b.dpr) + 'px';
      canvas.style.height = (ph / b.dpr) + 'px';
      ctx = canvas.getContext('2d', { alpha: false });
      b.ctx = ctx;
      ctx.setTransform(b.dpr, 0, 0, b.dpr, 0, 0);
      ctx.imageSmoothingQuality = 'high';
      b.basis = nieuwDoek(pw, ph);
      if (o.opMaat) o.opMaat(b);
      return b;
    };
    b.px = n => Math.round(n * b.dpr);
    b.doek = (breed, hoog) => {
      const d = nieuwDoek(Math.round(breed * b.dpr), Math.round(hoog * b.dpr));
      const c = d.getContext('2d');
      c.setTransform(b.dpr, 0, 0, b.dpr, 0, 0);
      return { doek: d, ctx: c };
    };
    // tekst als klein doek, LRU 64
    b.label = function (tekst, stijl) {
      const sleutel = tekst + '|' + stijl.font + '|' + stijl.kleur;
      let l = labels.get(sleutel);
      if (l) { labels.delete(sleutel); labels.set(sleutel, l); return l; }
      if (!meetCtx) meetCtx = nieuwDoek(1, 1).getContext('2d');      // één meetdoek, niet per label een nieuw
      const meet = meetCtx;
      meet.font = stijl.font;
      const br = Math.ceil(meet.measureText(tekst).width) + 4, ho = stijl.hoog || 20;
      const d = b.doek(br, ho);
      d.ctx.font = stijl.font; d.ctx.fillStyle = stijl.kleur; d.ctx.textBaseline = 'middle'; d.ctx.textAlign = 'center';
      d.ctx.fillText(tekst, br / 2, ho / 2);
      l = { doek: d.doek, breed: br, hoog: ho };
      labels.set(sleutel, l);
      if (labels.size > 64) labels.delete(labels.keys().next().value);
      return l;
    };
    b.tekenBasis = function () { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(b.basis, 0, 0); ctx.setTransform(b.dpr, 0, 0, b.dpr, 0, 0); };

    function frame(nu) {
      raf = 0;
      if (document.hidden) { laatsteVerborgen = true; if (o.naarEind) o.naarEind(b); b.beweegt = false; return; }
      const t0 = w.performance.now();
      const dt = vorige ? Math.min(250, nu - vorige) : 0;
      vorige = nu;
      acc += dt * b.tempo;
      while (acc >= STAP) { klok += STAP; acc -= STAP; if (o.stap) o.stap(klok, b); }
      if (C.geluid) C.geluid.tik();
      b.beweegt = !!o.update(klok + acc, b);
      o.teken(ctx, b);
      const js = w.performance.now() - t0;
      // meten: frametijd (tussen frames) en JS per frame
      if (dt > 0) {
        const m = b.meet;
        m.frames++;
        if (dt > 33) m.lang++;
        if (m.rondes <= 2 && m.tijden.length < 240) m.tijden.push(dt);
        if (w.__bordMeet && Array.isArray(w.__bordMeet.frames)) w.__bordMeet.frames.push({ ms: dt, js });
      }
      if (b.beweegt) raf = w.requestAnimationFrame(frame);
      else { vorige = 0; if (o.stil) o.stil(b); }
    }
    b.start = function () {
      if (raf) return b;
      laatsteVerborgen = false;
      vorige = 0;
      b.beweegt = true;
      raf = w.requestAnimationFrame(frame);
      return b;
    };
    b.klok = () => klok + acc;
    b.stop = function () { if (raf) w.cancelAnimationFrame(raf); raf = 0; b.beweegt = false; vorige = 0; };
    b.loopt = () => !!raf;
    b.verborgen = () => laatsteVerborgen;
    // na een ronde: p90 van de frametijd; boven 20 ms één keer naar DPR 1
    b.rondeKlaar = function () {
      const m = b.meet;
      m.rondes++;
      if (m.rondes === 2 && !m.dpr1 && m.tijden.length > 20) {
        const s = m.tijden.slice().sort((x, y) => x - y);
        m.p90 = s[Math.floor(s.length * 0.9)];
        if (m.p90 > 20 && b.dpr > 1) { m.dpr1 = true; b.maat(b.breed, b.hoog); if (o.opMaatWissel) o.opMaatWissel(b); }
      }
    };
    b.gebeurtenis = function (soort, x) { if (w.__bordMeet && Array.isArray(w.__bordMeet.log)) w.__bordMeet.log.push(Object.assign({ soort, t: w.performance.now() }, x)); };
    b.weg = function () { b.stop(); labels.clear(); };
    b.maat(o.breed, o.hoog);
    return b;
  }

  C.bord = bord;
  C.bord.nieuwDoek = nieuwDoek;
})(globalThis);
