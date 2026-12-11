/* Persoon: sprites voor minigames (M1-17, herbouwd in M3-04; ontwerp 06 v2 §2.3, STIJL.md §1 "klein formaat").
 * M3-10 neemt dit bestand over (hoekvarianten, schijfcache).
 *
 *   Persoon.spriteMaat(schermHoogte, zoom, dpr)  → H in apparaatpixels: ceil32(hoogte × zoom × min(dpr; 1,5)), 96..384
 *   Persoon.spritesNu(spec, {H, rijen, aan})      → { doek, beelden, sleutel, H, ms }      (meteen, op de hoofddraad)
 *   Persoon.sprites(spec, {H, rijen, aan})        → Promise<{ bitmap, beelden, sleutel, H, ms }>
 *
 * Rijen: 'staan' (voor), 'zij', 'achter' (stilstaan, één beeld) en de cycli 'lopen', 'rennen' (opzij, 8 beelden),
 * 'lopen-achter', 'rennen-achter', 'lopen-voor', 'rennen-voor'. Standaard: staan, zij, lopen.
 * Elk beeld komt uit de tekenlijst met houding en fase (houding.js), dus met dezelfde verhoudingen, hetzelfde licht en
 * dezelfde omtrek als het grote personage. Onder 120 px tekent de lijst vanzelf met minder detail (lod laag: twee
 * vullingen, dikkere omtrek), zodat het silhouet op 48 tot 160 px scherp blijft. H mag hier tot 48 omlaag.
 * beelden['lopen:3'] = { x, y, w, h, ax, ay } met ax, ay het anker (midden tussen de voeten, op de vloer).
 */
(function (wortel) {
  'use strict';
  const P = (wortel.OW || {}).Persoon;
  if (!P || !P.naarCanvas || !P.lijst) throw new Error('persoon-sprites: laad eerst persoon-lijst.js en persoon-canvas.js');

  const nu = () => (typeof performance !== 'undefined' ? performance : Date).now();
  function maakDoek(w, h) {
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function spriteMaat(schermHoogte, zoom, dpr) {
    const h = Math.ceil(schermHoogte * (zoom || 1) * Math.min(dpr || 1, 1.5) / 32) * 32;
    return Math.max(96, Math.min(384, h));
  }
  // rij → houding, kant en aantal beelden
  const RIJEN = {
    staan: { houding: null, kant: 'voor', n: 1 }, zij: { houding: null, kant: 'zij', n: 1 }, achter: { houding: null, kant: 'achter', n: 1 },
    lopen: { houding: 'lopen', kant: 'zij', n: 8 }, rennen: { houding: 'rennen', kant: 'zij', n: 8 },
    'lopen-achter': { houding: 'lopen', kant: 'achter', n: 8 }, 'rennen-achter': { houding: 'rennen', kant: 'achter', n: 8 },
    'lopen-voor': { houding: 'lopen', kant: 'voor', n: 8 }, 'rennen-voor': { houding: 'rennen', kant: 'voor', n: 8 },
  };

  function spritesNu(x, opties) {
    const t0 = nu();
    const o = opties || {};
    const spec = x && x.soort === 'spec' ? x : P.spec(x);
    const H = Math.max(48, Math.min(384, Math.round(o.H || 192)));
    const rijen = (Array.isArray(o.rijen) && o.rijen.length ? o.rijen : ['staan', 'zij', 'lopen']).filter((r) => RIJEN[r]);
    const aan = o.aan || P.basisKleding(spec);
    const sch = H / 360;                         // pixels per eenheid (een mens van 1,80 m is H hoog met haar en marge)
    const cw = Math.ceil(0.72 * H), ch = Math.ceil(1.12 * H);
    // klein en snel: tot 200 px twee vullingen per vlak met een dikke omtrek (silhouet, geen naden of patroon), daarboven midden
    const lod = o.lod || (H <= 200 ? 'laag' : 'midden');
    const lijst = [];
    for (const r of rijen) for (let i = 0; i < RIJEN[r].n; i++) lijst.push(r + ':' + i);
    const perRij = Math.max(1, Math.floor(2048 / cw)), kol = Math.min(perRij, lijst.length), rijAantal = Math.ceil(lijst.length / perRij);
    const doek = maakDoek(kol * cw, rijAantal * ch), ctx = doek.getContext('2d');
    const beelden = {};
    const snel = H <= 200;
    // Het hoofd is in elk beeld van een rij hetzelfde, alleen verschoven en gedraaid: één keer rasteren per aanzicht (achter-
    // en voorstuk apart, want lang haar valt achter de schouders), daarna per beeld met drawImage om de nek plaatsen.
    const HOOFD = {};
    const hoofdVan = (kant) => {
      if (HOOFD[kant]) return HOOFD[kant];
      const l = P.lijst(spec, { beeld: 'heel', maat: Math.round(430 * sch), aan, kant, houding: 'recht', lod, snel, deel: 'hoofd' });
      const delen = [l.items.filter((it) => it.z < 30), l.items.filter((it) => it.z >= 30)].map((items) => {
        if (!items.length) return null;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const it of items) { x0 = Math.min(x0, it.bb[0]); y0 = Math.min(y0, it.bb[1]); x1 = Math.max(x1, it.bb[2]); y1 = Math.max(y1, it.bb[3]); }
        x0 -= 3; y0 -= 3; x1 += 3; y1 += 3;
        const w = Math.ceil((x1 - x0) * sch), h = Math.ceil((y1 - y0) * sch), d = maakDoek(Math.max(1, w), Math.max(1, h));
        P.naarCanvas(d.getContext('2d'), { vb: [x0, y0, x1 - x0, y1 - y0], maat: h, verloop: l.verloop, items }, { breedte: (x1 - x0) * sch, hoogte: (y1 - y0) * sch });
        return { d, x0, y0 };
      });
      return (HOOFD[kant] = { delen, nek: l.nek, rot: l.rotHoofd });
    };
    lijst.forEach((naam, i) => {
      const cx0 = (i % perRij) * cw, cy0 = Math.floor(i / perRij) * ch;
      const ax = cx0 + cw / 2, ay = cy0 + ch - Math.round(0.04 * H);
      beelden[naam] = { x: cx0, y: cy0, w: cw, h: ch, ax: cw / 2, ay: ay - cy0 };
      const [rij, nr] = naam.split(':'), R = RIJEN[rij];
      const l = P.lijst(spec, { beeld: 'heel', maat: Math.round(430 * sch), aan, kant: R.kant, houding: R.houding || undefined, fase: R.houding ? +nr : undefined, lod, snel, deel: 'lijf' });
      const hd = hoofdVan(R.kant);
      const px = (x) => ax + (x - 110) * sch, py = (y) => ay + (y - 386) * sch;
      const plaatsHoofd = (deel) => {
        if (!deel) return;
        ctx.save(); ctx.translate(px(l.nek[0]), py(l.nek[1])); ctx.rotate(l.rotHoofd - hd.rot);
        ctx.drawImage(deel.d, (deel.x0 - hd.nek[0]) * sch, (deel.y0 - hd.nek[1]) * sch); ctx.restore();
      };
      ctx.save(); ctx.beginPath(); ctx.rect(cx0, cy0, cw, ch); ctx.clip();
      plaatsHoofd(hd.delen[0]);
      P.naarCanvas(ctx, l, { x: ax - 110 * sch, y: ay - (386 + 30) * sch, breedte: 220 * sch, hoogte: 430 * sch });
      plaatsHoofd(hd.delen[1]);
      if (snel) {
        // één verloop over de figuur: licht links, koel en donker rechts (de lichtregel van de grote tekening, in één keer)
        const g = ctx.createLinearGradient(ax - 40 * sch, 0, ax + 40 * sch, 0);
        g.addColorStop(0, 'rgba(255,226,180,0.16)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(0.62, 'rgba(14,20,44,0.18)'); g.addColorStop(1, 'rgba(10,14,34,0.34)');
        ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = g; ctx.fillRect(cx0, cy0, cw, ch); ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    });
    for (const kant of Object.keys(HOOFD)) for (const d of HOOFD[kant].delen) if (d) { d.d.width = 1; d.d.height = 1; }
    return { doek, beelden, sleutel: spec.sleutel + '|H' + H + '|' + rijen.join(','), H, ms: nu() - t0 };
  }

  function sprites(x, opties) {
    const r = spritesNu(x, opties);
    if (typeof createImageBitmap !== 'function') return Promise.resolve(Object.assign({ bitmap: r.doek }, r));
    return createImageBitmap(r.doek).then((bitmap) => { r.doek.width = 1; r.doek.height = 1; return { bitmap, beelden: r.beelden, sleutel: r.sleutel, H: r.H, ms: r.ms }; });
  }

  Object.assign(P, { sprites, spritesNu, spriteMaat, SPRITE_RIJEN: RIJEN, LOPEN: (P.houding || {}).CYCLI ? P.houding.CYCLI.lopen : null });
}(typeof globalThis !== 'undefined' ? globalThis : this));
