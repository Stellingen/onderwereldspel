/* De man (besluit eigenaar 18 december, docs/revamp/bouw/STIJL.md): één personage in gestileerd realisme, dat ouder wordt met
 * zijn rang. Dit bestand is de kern: kleur, paden, de lichtregel, maten van het lichaam per leeftijd, en de ingang.
 *
 *   OW.Man.teken(ctx, spec, opties)   tekent in een 2D-context (ook OffscreenCanvas). Geeft {ms} terug.
 *   OW.Man.doek(spec, opties)         → canvas op maat (opties.hoogte in px, opties.dpr)
 *   OW.Man.trapVanRang(rang)          → 0..4 (uit gedeeld/persoon/leeftijd.js)
 *   OW.Man.KADER[beeld]               de uitsnede per beeld in eenheden
 *
 * spec:   { huid: 'h02'..'h11', haar: { snit, kleur }, baard, outfit: 'straat'|'midden'|'top', leeftijd: 0..4 }
 *         Zonder leeftijd maar met rang volgt de leeftijd uit de rang. De speler kiest de leeftijd nooit.
 * opties: { kant: 'voor'|'zij', beeld: 'heel'|'buste'|'hoofd', x, y, breedte, hoogte (px in de context), handen: 'langs'|'zakken' }
 *
 * Eenheden: het hoofd (kruin tot kin) is 100, de man 750 (7,5 hoofden). x = 0 is het midden, y = 0 de kruin, y = 750 de vloer.
 * Licht van linksboven; een koele rand van licht aan de rechterkant; een slagschaduw op de grond naar rechtsachter.
 * Lijnen zijn dun (schermpixels, niet dikker bij inzoomen), in de diepe tint van het vlak, alleen op de buitenrand van een vorm.
 *
 * Zachte overgangen gaan via de schaduw van het canvas (shadowBlur met een verschoven vorm): dat werkt in elke browser en
 * in een worker, ook waar ctx.filter ontbreekt.
 */
(function (wortel) {
  'use strict';
  const OW = wortel.OW = wortel.OW || {};
  const Man = OW.Man = OW.Man || {};
  const LT = OW.PersoonLeeftijd || (typeof require === 'function' ? require('../../../../../gedeeld/persoon/leeftijd.js') : null);

  /* ================================================================ kleur ==== */
  const RGB = new Map();
  function rgb(h) {
    let c = RGB.get(h);
    if (!c) { const n = parseInt(h.slice(1), 16); c = [n >> 16 & 255, n >> 8 & 255, n & 255]; RGB.set(h, c); }
    return c;
  }
  const hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
  const rgba = (h, a) => { const c = rgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + Math.max(0, Math.min(1, a)) + ')'; };
  // verzadiging schuiven (f < 1 grijzer)
  const verzadig = (h, f) => { const c = rgb(h), g = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return hex(c.map((v) => g + (v - g) * f)); };
  const donker = (h, f) => mix(h, '#000000', f);
  const licht = (h, f) => mix(h, '#ffffff', f);

  // Tonen van een stof of materiaal: l licht, b basis, s schaduw (kernschaduw), d diep, r rand van licht, k omtrek.
  // Schaduw iets koeler en voller; het licht iets warmer. Glans (leer) maakt het licht sterker en de basis donkerder.
  const TONEN = new Map();
  function tonen(b, o) {
    const sl = b + JSON.stringify(o || 0); if (TONEN.has(sl)) return TONEN.get(sl);
    const g = (o && o.glans) || 0;
    const t = {
      b,
      l: mix(licht(b, 0.16 + g * 0.2), '#ffe2b8', 0.1),
      s: mix(donker(b, 0.42), '#0b1a2e', 0.12),
      d: mix(donker(b, 0.62), '#06101c', 0.1),
      r: mix(licht(b, 0.3), '#9ab8d8', 0.45),
      k: mix(donker(b, 0.55), '#05080c', 0.25),
    };
    TONEN.set(sl, t); return t;
  }

  /* ================================================================ toeval ==== */
  function rng(zaad) {
    let s = (zaad >>> 0) || 0x9e3779b9;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  /* ================================================================ paden ==== */
  // Een vloeiende vorm door punten (Catmull-Rom naar bezier). Een punt [x, y, 1] is een hoek.
  function glad(pts, open, span) {
    const t = span == null ? 1 : span;
    const p = new Path2D(), n = pts.length;
    const bb = [Infinity, Infinity, -Infinity, -Infinity];
    for (const q of pts) { if (q[0] < bb[0]) bb[0] = q[0]; if (q[1] < bb[1]) bb[1] = q[1]; if (q[0] > bb[2]) bb[2] = q[0]; if (q[1] > bb[3]) bb[3] = q[1]; }
    p.moveTo(pts[0][0], pts[0][1]);
    const last = open ? n - 1 : n;
    for (let i = 0; i < last; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % n];
      const p0 = open ? pts[Math.max(0, i - 1)] : pts[(i - 1 + n) % n];
      const p3 = open ? pts[Math.min(n - 1, i + 2)] : pts[(i + 2) % n];
      const c1 = p1[2] ? [p1[0], p1[1]] : [p1[0] + (p2[0] - p0[0]) / 6 * t, p1[1] + (p2[1] - p0[1]) / 6 * t];
      const c2 = p2[2] ? [p2[0], p2[1]] : [p2[0] - (p3[0] - p1[0]) / 6 * t, p2[1] - (p3[1] - p1[1]) / 6 * t];
      p.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]);
    }
    if (!open) p.closePath();
    p.bb = bb;
    return p;
  }
  // Spiegel een halve vorm (rechterkant, x ≥ 0, van boven naar onder) tot een hele, met optionele middenpunten.
  function spiegel(half) {
    const r = half.slice(), l = half.slice().reverse().map((q) => [-q[0], q[1], q[2]]);
    // punten op x = 0 niet dubbel
    if (r.length && r[r.length - 1][0] === 0) l.shift();
    if (r.length && r[0][0] === 0) l.pop();
    return r.concat(l);
  }
  const ellips = (cx, cy, rx, ry, rot) => { const p = new Path2D(); p.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, Math.PI * 2); p.bb = [cx - rx, cy - ry, cx + rx, cy + ry]; return p; };
  const lijnPad = (pts, span) => glad(pts, true, span);
  function verschoven(p, dx, dy) { const q = new Path2D(); q.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy])); return q; }
  // de sikkel: wat van p overblijft als je hem met (dx, dy) verschoven wegneemt (evenodd binnen het knippad van p)
  function sikkel(p, dx, dy) { const q = new Path2D(); q.addPath(p); q.addPath(p, new DOMMatrix([1, 0, 0, 1, dx, dy])); return q; }

  /* ================================================================ licht ==== */
  const schaal = (ctx) => { const m = ctx.getTransform(); return Math.hypot(m.a, m.b) || 1; };
  const VER = 4000;
  // Zacht vullen of trekken: de vorm wordt ver weg getekend en alleen zijn vervaagde schaduw komt terug op zijn plek.
  function zacht(ctx, blur, kleur, a, teken) {
    if (!(a > 0)) return;
    const s = schaal(ctx);
    if (blur * s < 0.6) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = kleur; ctx.strokeStyle = kleur; teken(ctx); ctx.restore(); return; }
    ctx.save();
    ctx.shadowColor = rgba(kleur, a);
    ctx.shadowBlur = blur * s;
    // de schaduw schuift in apparaatpixels: precies terug wat translate(-VER, 0) in dit (misschien gedraaide of
    // scheefgetrokken) assenstelsel verschoof; anders staat elk zacht detail van een gekantelde romp ernaast (B1)
    const m = ctx.getTransform();
    const recht = Math.abs(m.b) < 1e-6;
    ctx.shadowOffsetX = recht ? VER * s : VER * m.a; ctx.shadowOffsetY = recht ? 0 : VER * m.b;
    ctx.translate(-VER, 0);
    ctx.fillStyle = '#000'; ctx.strokeStyle = '#000';
    teken(ctx);
    ctx.restore();
  }
  const zachtVlak = (ctx, p, kleur, a, blur, regel) => zacht(ctx, blur, kleur, a, (g) => g.fill(p, regel || 'nonzero'));
  function zachtLijn(ctx, p, kleur, a, w, blur, cap) {
    zacht(ctx, blur, kleur, a, (g) => { g.lineWidth = w; g.lineCap = cap || 'round'; g.lineJoin = 'round'; g.stroke(p); });
  }
  // Dunne lijn in schermpixels.
  function omtrek(ctx, p, kleur, px, a) {
    ctx.save(); ctx.globalAlpha *= (a == null ? 1 : a); ctx.strokeStyle = kleur; ctx.lineWidth = (px || 1) / schaal(ctx);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(p); ctx.restore();
  }
  function lijn(ctx, p, kleur, w, a, cap) {
    ctx.save(); ctx.globalAlpha *= (a == null ? 1 : a); ctx.strokeStyle = kleur; ctx.lineWidth = w; ctx.lineCap = cap || 'round'; ctx.lineJoin = 'round'; ctx.stroke(p); ctx.restore();
  }
  function vlak(ctx, p, kleur, a) { ctx.save(); ctx.globalAlpha *= (a == null ? 1 : a); ctx.fillStyle = kleur; ctx.fill(p); ctx.restore(); }

  /* Een vorm met volume. o:
   *   as     hoek van de lengteas in radialen (0 = staand); het verloop loopt er dwars op, van licht (links) naar schaduw
   *   kern   plaats van de kernschaduw (0..1, standaard 0.74), terugkaats aan de schaduwrand
   *   boven  hoeveel lichter de bovenkant (0..1), onder: hoeveel donkerder de onderkant
   *   rand   breedte van de koele lichtrand rechts (eenheden), 0 = geen
   *   lijn   omtrek in px (standaard 1), 0 = geen
   *   binnen fn(ctx) tekent details binnen het knippad (plooien, naden)
   */
  function vorm(ctx, p, t, o) {
    o = o || {};
    const bb = o.bb || p.bb;
    const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
    const as = o.as || 0, ca = Math.cos(as), sa = Math.sin(as);
    const half = Math.max(4, Math.abs((bb[2] - bb[0]) / 2 * ca) + Math.abs((bb[3] - bb[1]) / 2 * sa));
    const k = o.kern == null ? 0.74 : o.kern;
    ctx.save();
    ctx.clip(p);
    const gr = ctx.createLinearGradient(cx - ca * half, cy + sa * half, cx + ca * half, cy - sa * half);
    gr.addColorStop(0, o.vlak ? t.b : t.l);
    gr.addColorStop(Math.max(0.05, k - 0.46), t.b);
    gr.addColorStop(Math.max(0.1, k - 0.2), mix(t.b, t.s, 0.35));
    gr.addColorStop(k, t.s);
    gr.addColorStop(Math.min(0.97, k + 0.14), t.s);
    gr.addColorStop(1, mix(t.s, t.r, o.terug == null ? 0.3 : o.terug));
    ctx.fillStyle = gr; ctx.fill(p);
    // boven lichter, onder donkerder (licht van boven)
    const bo = o.boven == null ? 0.08 : o.boven, on = o.onder == null ? 0.22 : o.onder;
    if (bo || on) {
      const gv = ctx.createLinearGradient(0, bb[1], 0, bb[3]);
      gv.addColorStop(0, rgba(t.l, bo)); gv.addColorStop(0.4, rgba(t.l, 0)); gv.addColorStop(0.65, rgba(t.d, 0)); gv.addColorStop(1, rgba(t.d, on));
      ctx.fillStyle = gv; ctx.fill(p);
    }
    if (o.binnen) o.binnen(ctx, t);
    const rw = o.rand == null ? 2.2 : o.rand;
    if (rw > 0) zachtVlak(ctx, sikkel(p, -rw, rw * 0.15), t.r, o.randA == null ? 0.55 : o.randA, rw * 0.5, 'evenodd');
    ctx.restore();
    const lw = o.lijn == null ? 1 : o.lijn;
    if (lw > 0) omtrek(ctx, p, o.lijnKleur || t.k, lw, o.lijnA == null ? 0.85 : o.lijnA);
  }

  // Een tussenlaag ter grootte van een kader (eenheden): teken(g) tekent erin met dezelfde transformatie, daarna gaat hij in één
  // keer op ctx. Nodig voor zachte overgangen naar doorzichtig (haar dat vervaagt), want een knippad is altijd hard.
  function laag(ctx, kader, teken) {
    const m = ctx.getTransform();
    const xs = [kader[0], kader[2]].map((x) => m.a * x + m.e), ys = [kader[1], kader[3]].map((y) => m.d * y + m.f);
    const x0 = Math.floor(Math.min(...xs)), y0 = Math.floor(Math.min(...ys));
    const w = Math.max(1, Math.ceil(Math.max(...xs)) - x0), h = Math.max(1, Math.ceil(Math.max(...ys)) - y0);
    const d = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = d.getContext('2d');
    g.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0);
    teken(g);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(d, x0, y0); ctx.restore();
  }

  // Slagschaduw op de grond: een zacht ovaal onder de voeten en een lange vlek naar rechtsachter.
  function grondschaduw(ctx, cx, y, breed) {
    zachtVlak(ctx, ellips(cx + breed * 0.35, y - 2, breed * 1.25, 9), '#000000', 0.32, 14);
    zachtVlak(ctx, ellips(cx, y, breed * 0.95, 7), '#000000', 0.55, 6);
  }

  /* ================================================================ huid en haar ==== */
  // Zes huidskleuren (de ids van gedeeld/persoon/persoon.js), iets ingetogener dan het oude palet.
  // b basis, l licht, s schaduw (warmer en voller: licht dat door de huid gaat), d diep, lip.
  const HUID_BASIS = { h02: '#e5c2a3', h04: '#cba57f', h05: '#b78a6c', h07: '#966a4e', h09: '#6f4c30', h11: '#47301f' };
  const HUID = {};
  for (const id of Object.keys(HUID_BASIS)) {
    const b = HUID_BASIS[id], L = rgb(b).reduce((a, v) => a + v, 0) / 765;
    HUID[id] = {
      id, b, L,
      l: mix(b, '#ffe6cc', L > 0.7 ? 0.14 : L > 0.5 ? 0.24 : 0.22),
      s: mix(donker(b, L > 0.5 ? 0.24 : 0.3), '#7a2a1a', 0.12),
      d: mix(donker(b, L > 0.5 ? 0.46 : 0.5), '#3a0e08', 0.12),
      r: mix(b, '#a9c2dc', L > 0.4 ? 0.3 : 0.38),
      k: mix(donker(b, 0.58), '#1a0806', 0.2),
      lip: mix(donker(b, 0.12), '#9a4a40', L > 0.5 ? 0.22 : 0.12),
      glans: mix(b, '#ffffff', L > 0.5 ? 0.45 : 0.3),
    };
  }
  // Vier haarkleuren. Grijs komt per leeftijd erbij (mix naar staalgrijs en daarna wit).
  const HAAR = { zwart: '#1b1815', donkerbruin: '#36261c', bruin: '#5b402b', blond: '#8c7252' };
  const GRIJS = '#86847f', WIT = '#b5b3ae';
  function haarTonen(kleur, grijs) {
    let b = HAAR[kleur] || kleur || HAAR.donkerbruin;
    if (grijs > 0) b = grijs < 0.6 ? mix(b, GRIJS, grijs / 0.6) : mix(GRIJS, WIT, (grijs - 0.6) / 0.4);
    const L = rgb(b).reduce((a, v) => a + v, 0) / 765;
    return { b, l: mix(b, '#e8dcc8', 0.18 + L * 0.2), s: donker(b, 0.38), d: donker(b, 0.6), r: mix(b, '#9ab8d8', 0.35), k: donker(b, 0.55), L };
  }

  /* ================================================================ leeftijd en maten ==== */
  // Vijf trappen. Getallen in eenheden (hoofd = 100). Halve breedtes.
  const LEEFTIJD = [
    //    lijn: rimpels 0..1, grijs: haar 0..1, wijk: terugwijkende haarlijn, kaak, nek, schouder, borst, taille, heup, val (schouders lager)
    { jaar: 22, lijn: 0.00, grijs: 0.00, slaap: 0, wijk: 0, dun: 0, kaak: 29, kin: 12, nek: 21, wang: -2.2, schouder: 111, borst: 83, taille: 61, heup: 66, val: 0, zak: 0, buik: 0, wal: 0.0 },
    { jaar: 30, lijn: 0.32, grijs: 0.00, slaap: 0.05, wijk: 2, dun: 0, kaak: 29.6, kin: 13, nek: 22, wang: 0, schouder: 115, borst: 87, taille: 64, heup: 68, val: 0, zak: 0.05, buik: 0, wal: 0.2 },
    { jaar: 40, lijn: 0.48, grijs: 0.08, slaap: 0.25, wijk: 4, dun: 0.1, kaak: 30.2, kin: 13.5, nek: 23, wang: 0.5, schouder: 116, borst: 89, taille: 69, heup: 71, val: 1.5, zak: 0.25, buik: 0.3, wal: 0.45 },
    { jaar: 50, lijn: 0.72, grijs: 0.3, slaap: 0.7, wijk: 7, dun: 0.25, kaak: 30.8, kin: 14, nek: 24, wang: 1.2, schouder: 115, borst: 90, taille: 74, heup: 73, val: 2, zak: 0.55, buik: 0.6, wal: 0.7 },
    { jaar: 60, lijn: 1.00, grijs: 0.78, slaap: 1, wijk: 10, dun: 0.45, kaak: 31.2, kin: 14.5, nek: 24.5, wang: 2, schouder: 112, borst: 89, taille: 78, heup: 75, val: 3, zak: 0.85, buik: 0.85, wal: 1 },
  ];
  function leeftijdVan(spec) {
    if (spec && spec.leeftijd != null) return Math.max(0, Math.min(4, Math.round(spec.leeftijd)));
    if (spec && spec.rang != null) return trapVanRang(spec.rang);
    return 1;
  }
  function trapVanRang(rang) { return LT ? LT.trapVanRang(rang) : Math.max(0, Math.min(4, Math.floor((rang || 0) / 4))); }

  // Uitsnede per beeld (eenheden): [x, y, breedte, hoogte]. De man staat met de voeten op y = 750.
  const KADER = {
    heel: [-175, -32, 350, 812],
    buste: [-118, -18, 236, 236],
    hoofd: [-66, -10, 132, 132],
    portret: [-74, -6, 148, 148],          // hoofd en schouders: het portret in de bovenbalk (B4, ui/man-kiezer.js OW.manPortret)
  };

  /* ================================================================ ingang ==== */
  const nu = () => (typeof performance !== 'undefined' ? performance : Date).now();
  function normaal(spec) {
    const s = Object.assign({}, spec || {});
    s.huid = HUID[s.huid] ? s.huid : 'h05';
    s.haar = Object.assign({ snit: 'opgeschoren', kleur: 'donkerbruin' }, s.haar || {});
    s.baard = s.baard || 'stoppels';
    s.outfit = s.outfit || 'straat';
    s.trap = leeftijdVan(s);
    return s;
  }

  function teken(ctx, spec, opties) {
    const t0 = nu();
    const o = Object.assign({ kant: 'voor', beeld: 'heel', x: 0, y: 0 }, opties || {});
    const s = normaal(spec);
    const kader = KADER[o.beeld] || KADER.heel;
    const h = o.hoogte || 400, b = o.breedte || h * kader[2] / kader[3];
    const sch = Math.min(b / kader[2], h / kader[3]);
    const ox = o.x + (b - kader[2] * sch) / 2, oy = o.y + (h - kader[3] * sch) / 2;
    ctx.save();
    if (o.knip !== false) { ctx.beginPath(); ctx.rect(o.x, o.y, b, h); ctx.clip(); }
    ctx.transform(sch, 0, 0, sch, ox - kader[0] * sch, oy - kader[1] * sch);
    const L = LEEFTIJD[s.trap];
    const c = {                         // context voor alle tekenaars
      spec: s, L, trap: s.trap, kant: o.kant, beeld: o.beeld, handen: o.handen || null, houding: o.houding || null, fase: o.fase || 0, schaduw: o.schaduw,
      huid: HUID[s.huid], haar: haarTonen(s.haar.kleur, L.grijs), haarSlaap: haarTonen(s.haar.kleur, Math.min(0.85, L.grijs + L.slaap * 0.35)), baard: haarTonen(s.haar.kleur, Math.min(0.52, L.grijs * 0.6 + L.slaap * 0.12)),
      rnd: rng(0x51a7 + s.trap * 977 + (s.huid.charCodeAt(2) || 0)),
    };
    c.px = 1 / schaal(ctx);         // eenheden per apparaatpixel
    c.fijn = schaal(ctx);           // apparaatpixels per eenheid: bepaalt hoeveel detail zin heeft
    if (Man.lichaam) Man.lichaam(ctx, c);
    ctx.restore();
    return { ms: nu() - t0 };
  }

  function doek(spec, opties) {
    const o = Object.assign({ beeld: 'heel' }, opties || {});
    const kader = KADER[o.beeld] || KADER.heel, dpr = o.dpr || 1;
    const h = o.hoogte || 400, b = Math.round(o.breedte || h * kader[2] / kader[3]);
    const d = typeof OffscreenCanvas === 'function' && o.offscreen !== false ? new OffscreenCanvas(Math.round(b * dpr), Math.round(h * dpr))
      : Object.assign(document.createElement('canvas'), { width: Math.round(b * dpr), height: Math.round(h * dpr) });
    const g = d.getContext('2d');
    g.scale(dpr, dpr);
    teken(g, spec, Object.assign({}, o, { x: 0, y: 0, breedte: b, hoogte: h }));
    return d;
  }

  /* ================================================================ tijd (B1, 19 december) ==== */
  // Verlopen voor beweging: t van 0 tot 1 in, 0 tot 1 uit (behalve aanloop en doorloop, die schieten even onder 0 of over 1).
  // Nooit lineair tussen twee standen, behalve een cyclus die al vloeiend is. Zie docs/revamp/bouw/overleg/personage.md, "B1".
  const klem = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
  const tijd = {
    lineair: (t) => klem(t),
    aanzet: (t) => { t = klem(t); return t * t * t; },                                   // langzaam weg, snel aan het eind
    uitloop: (t) => { t = 1 - klem(t); return 1 - t * t * t; },                          // snel weg, rustig tot stilstand
    aanUit: (t) => { t = klem(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
    zacht: (t) => { t = klem(t); return t * t * (3 - 2 * t); },                         // smoothstep, voor ademen en wegen
    // aanloop: eerst even terug (k = hoe ver, 0,1 = 10%), dan snel naar 1
    aanloop: (t, k) => { t = klem(t); const c = (k == null ? 0.12 : k) * 14.5; return t * t * ((c + 1) * t - c); },
    // doorloop: schiet over 1 heen en komt terug (k = hoeveel)
    doorloop: (t, k) => { t = klem(t) - 1; const c = (k == null ? 0.12 : k) * 14.5; return 1 + t * t * ((c + 1) * t + c); },
    // veer: van 0 naar 1 met nadeinen (demp: hoe snel het uitdooft, golf: hoe vaak het deint); veer(1) = 1
    veer: (t, demp, golf) => {
      t = klem(t); const d = demp == null ? 5 : demp, w = (golf == null ? 2.2 : golf) * Math.PI;
      const ruw = (x) => 1 - Math.exp(-d * x) * Math.cos(w * x);
      return t >= 1 ? 1 : ruw(t) + (1 - ruw(1)) * t;
    },
    // naveer: de uitslag van iets dat achterloopt (jaspand, ketting): x(t) van een gedempte veer na een schok van 1 op t = 0
    naveer: (t, demp, golf) => { t = Math.max(0, t); const d = demp == null ? 5 : demp, w = (golf == null ? 2.2 : golf) * Math.PI; return Math.exp(-d * t) * Math.sin(w * t); },
    // tussen a en b op t met een verloop (naam of functie)
    tussen: (a, b, t, verloop) => { const f = typeof verloop === 'function' ? verloop : tijd[verloop || 'aanUit'] || tijd.aanUit; return a + (b - a) * f(t); },
  };

  Object.assign(Man, {
    tijd,
    teken, doek, trapVanRang, leeftijdVan, KADER, LEEFTIJD, HUID, HAAR, normaal,
    // gereedschap voor de andere man-bestanden
    k: { rgb, hex, mix, rgba, verzadig, donker, licht, tonen, haarTonen, rng, glad, spiegel, ellips, lijnPad, verschoven, sikkel,
      schaal, laag, zacht, zachtVlak, zachtLijn, omtrek, lijn, vlak, vorm, grondschaduw },
  });
}(typeof globalThis !== 'undefined' ? globalThis : this));
