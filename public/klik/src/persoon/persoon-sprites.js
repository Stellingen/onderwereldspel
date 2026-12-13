/* Persoon: spritebladen voor minigames (M1-17, herbouwd in M3-04, overgenomen door M3-10; ontwerp 06 v2 §2.3, advies 06-06,
 * STIJL.md §1 "klein formaat").
 *
 *   Persoon.spriteMaat(schermHoogte, zoom, dpr)  → H in apparaatpixels: ceil32(hoogte × zoom × min(dpr; 1,5)), 96..384
 *   Persoon.spritesNu(spec, {H, rijen, aan})      → { doek, beelden, sleutel, H, ms }       (meteen, zonder tussenopslag)
 *   Persoon.sprites(spec, {H, rijen, aan})        → Promise<{ bitmap, beelden, sleutel, H, ms, bron }>
 *   Persoon.vooraf(spelId | {rijen, hoogte, doek}) → Promise: bouwt het blad van jouw personage in rustige stukjes, zodat
 *                                                   Persoon.sprites bij het openen van het spel uit de tussenopslag komt
 *                                                   (met je kleren uit de kast: OW.schil.kleding(), zoals het raamwerk)
 *   Persoon.spriteOpslag: { stats(), leeg(), MAX_BYTES }
 *
 * Rijen (beeld 'rij:i'; anker ax, ay = midden tussen de voeten, op de vloer, in elke cel van een rij gelijk):
 *   staan (voor), zij, achter                    stilstaan, één beeld
 *   lopen, rennen (8)                            cycli opzij; ook lopen-achter, rennen-achter, lopen-voor, rennen-voor
 *   sluipen (4)  bukken (1)  grijpen (2: reiken, gepakt)  springen (2)  vallen (4: struikelen tot plat)   opzij
 *   juichen (2)  balen (2)                       van voren
 *   elke rij ook met -voor, -zij of -achter (bijvoorbeeld 'sluipen-achter', 'juichen-zij')
 *   borst (6)                                    borstbeeld van voren in de zes stemmingen; ook 'borst:blij' enz.
 * Standaard: staan, zij, lopen.
 *
 * Hoe een beeld ontstaat. Elk lijf komt uit de tekenlijst met houding en fase (houding.js), dus met dezelfde verhoudingen,
 * kleding en snitten als het grote personage. Het hoofd (gezicht, haar, hoed) wordt per aanzicht één keer op volle kwaliteit
 * gerasterd en per beeld om de nek gezet en gedraaid: losse delen, het duurste deel maar één keer. Het lijf tekent dit
 * bestand zelf in de lichtregel van STIJL.md op spritemaat: per vlak licht, basis, schaduwband en koel randlicht (met
 * knippaden en verschuiven, zonder nieuwe paden), een dikkere omtrek aan de schaduwkant, en van de details alleen wat op
 * 96 tot 160 px nog leest (plooien, naden, rits, zakken; geen lijntjes onder een halve pixel).
 *
 * Nieuwe houdingen (sp-…) staan hieronder als tabellen in de vorm van houding.js en worden alleen toegevoegd als houding.js
 * ze nog niet heeft (overleg personage: M3-04 mag ze overnemen).
 *
 * Tussenopslag: geheugen in bytes (telefoon 8 MB, computer 16 MB), het langst niet gebruikte eruit; elke aanvraag krijgt een
 * eigen kopie van het bitmap (het raamwerk sluit het zijne na het spel). Daaronder IndexedDB via Persoon.schijf (PNG).
 * Een blad op H' tussen H en 1,34 H met minstens de gevraagde rijen telt ook (het raamwerk schaalt met blad.H).
 * Tijdens een spel wordt hier niets gebouwd: alles gebeurt in vooraf of bij het openen (uitleg).
 */
(function (wortel) {
  'use strict';
  const P = (wortel.OW || {}).Persoon;
  if (!P || !P.naarCanvas || !P.lijst) throw new Error('persoon-sprites: laad eerst persoon-lijst.js en persoon-canvas.js');

  const SPRITE_VERSIE = 3;                 // 3: dekkend binnen de omtrek (oude bladen in de tussenopslag vervallen)
  const nu = () => (typeof performance !== 'undefined' ? performance : Date).now();
  function maakDoek(w, h) {
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  function spriteMaat(schermHoogte, zoom, dpr) {
    const h = Math.ceil(schermHoogte * (zoom || 1) * Math.min(dpr || 1, 1.5) / 32) * 32;
    return Math.max(96, Math.min(384, h));
  }

  /* ================================================================ houdingen voor sprites ==== */
  // Cycli (hoeken per beeld, zoals CYCLI in houding.js). Voor een vaste houding met hooguit vier beelden: been aan de kijkerkant
  // (eigen links, 1) op index f, het verre been op f + 4; arm aan de kijkerkant op f + 4, de verre arm op f.
  function vast(beelden, extra) {
    const t = { dij: [], knie: [], voet: [], arm: [], el: [], zweef: [], buig: 0, bekkenGier: 0, rompGier: 0, bekkenRol: 0 };
    for (let i = 0; i < 4; i++) {
      const b = beelden[Math.min(i, beelden.length - 1)];
      t.dij[i] = b.been[0]; t.knie[i] = b.been[1]; t.voet[i] = b.been[2];
      t.dij[i + 4] = b.verBeen[0]; t.knie[i + 4] = b.verBeen[1]; t.voet[i + 4] = b.verBeen[2];
      t.arm[i + 4] = b.arm[0]; t.el[i + 4] = b.arm[1];
      t.arm[i] = b.verArm[0]; t.el[i] = b.verArm[1];
      t.zweef[i] = b.zweef || 0; t.zweef[i + 4] = b.zweef || 0;
    }
    return Object.assign(t, extra);
  }
  const L = (P.houding || {}).CYCLI && P.houding.CYCLI.lopen;
  const SP_CYCLI = {
    // sluipen: de looptabel kleiner en door de knieën, voorover; armen half voor het lijf (advies 06-06 §3.2)
    'sp-sluipen': L ? {
      dij: L.dij.map((v) => v * 0.6 + 34), knie: L.knie.map((v) => v * 0.6 + 58), voet: L.voet.map((v) => v * 0.6 - 6),
      arm: L.arm.map((v) => v * 0.35 + 34), el: L.el.map((v) => v * 0.5 + 58),
      buig: 22, bekkenGier: 4, rompGier: -5, bekkenRol: 2, zweef: [0, 0, 0, 0, 0, 0, 0, 0],
    } : null,
    // bukken: diep door de knieën, romp voorover, handen voor de knieën
    'sp-bukken': vast([{ been: [96, 128, 6], verBeen: [70, 132, -8], arm: [46, 62], verArm: [30, 70] }], { buig: 32 }),
    // grijpen: uitvallen met de arm aan de kijkerkant gestrekt naar voren, dan de vuist terug
    'sp-grijpen': vast([
      { been: [30, 22, 4], verBeen: [-22, 14, -8], arm: [84, 6], verArm: [-28, 34] },
      { been: [26, 18, 2], verBeen: [-18, 12, -6], arm: [70, 72], verArm: [-20, 40] },
    ], { buig: 12 }),
    // springen: afzet in de knieën, dan gestrekt in de lucht met de armen omhoog
    'sp-springen': vast([
      { been: [52, 84, 0], verBeen: [44, 88, -6], arm: [-34, 40], verArm: [-40, 36] },
      { been: [28, 46, -18], verBeen: [-14, 34, -26], arm: [150, 22], verArm: [128, 30], zweef: 34 },
    ], { buig: 4 }),
    // vallen: struikelen (de verre voet blijft haken), armen naar voren om op te vangen; de draaiing komt bij het tekenen
    'sp-vallen': vast([
      { been: [8, 10, 2], verBeen: [-36, 64, -20], arm: [96, 26], verArm: [64, 34] },
      { been: [14, 18, 0], verBeen: [-44, 76, -24], arm: [118, 18], verArm: [92, 22] },
      { been: [6, 14, -10], verBeen: [-30, 58, -18], arm: [150, 12], verArm: [134, 16] },
      { been: [0, 8, -16], verBeen: [-10, 30, -20], arm: [170, 8], verArm: [160, 10] },
    ], { buig: 14 }),
  };
  // Vaste houdingen in de vorm van HOUDINGEN in houding.js (armen met hang [φ naar voren, α naar buiten]).
  const SP_HOUDINGEN = {
    // juichen: beide armen in een V omhoog, kin op; het tweede beeld hoger (een sprongetje zet dit bestand eronder)
    'sp-juichen': {
      bekken: { x: 2, rol: 2, gier: -2 }, romp: { rol: -2, gier: 4, buig: -6 }, hoofd: { rol: 2, gier: -4, knik: 10 },
      stand: { voet: [12, 0, 12, 0] }, vrij: { voet: [18, 4, 18, 0], knie: 0.6 },
      arm: { stand: { hang: [176, 28], el: 26, binnen: -20, hand: 'vuist' }, vrij: { hang: [176, 30], el: 26, binnen: -20, hand: 'vuist' } },
    },
    'sp-juichen2': {
      bekken: { x: 0, rol: 0, gier: 0 }, romp: { rol: 0, gier: 2, buig: -8 }, hoofd: { rol: -2, gier: -2, knik: 12 },
      stand: { voet: [10, 0, 10, 0] }, vrij: { voet: [12, -2, 14, 0], knie: 1.2 },
      arm: { stand: { hang: [184, 18], el: 8, binnen: -10, hand: 'vuist' }, vrij: { hang: [184, 20], el: 8, binnen: -10, hand: 'vuist' } },
    },
    // balen: schouders omlaag, voorover, hoofd naar beneden, handen naar het hoofd (beeld 2)
    'sp-balen': {
      bekken: { x: 5, rol: 5, gier: -4 }, romp: { rol: -5, gier: 6, buig: 10 }, hoofd: { rol: 9, gier: -12, knik: -18 },
      stand: { voet: [4, 0, 10, 0] }, vrij: { voet: [22, 6, 26, 0], knie: 1.6 },
      arm: { stand: { zak: true, hand: 'zak' }, vrij: { zak: true, hand: 'zak' } }, schouderOp: -3,
    },
    'sp-balen2': {
      bekken: { x: 4, rol: 4, gier: -4 }, romp: { rol: -4, gier: 6, buig: 8 }, hoofd: { rol: 4, gier: -6, knik: -12 },
      stand: { voet: [6, 0, 10, 0] }, vrij: { voet: [20, 4, 24, 0], knie: 1.4 },
      arm: { stand: { hang: [150, 62], el: 150, binnen: 120, hand: 'los' }, vrij: { hang: [150, 64], el: 150, binnen: 120, hand: 'los' } },
    },
  };
  function registreerHoudingen() {
    const Hd = P.houding;
    if (!Hd || !Hd.CYCLI || !Hd.HOUDINGEN) return false;
    for (const [n, t] of Object.entries(SP_CYCLI)) if (t && !Hd.CYCLI[n]) Hd.CYCLI[n] = t;
    for (const [n, t] of Object.entries(SP_HOUDINGEN)) if (!Hd.HOUDINGEN[n]) Hd.HOUDINGEN[n] = t;
    return true;
  }
  registreerHoudingen();

  /* ================================================================ rijen ==== */
  // b: per beeld {houding, fase, draai (graden, om het anker), kop (extra hoofdhoek), op (lijf omhoog in eenheden)}
  // cel: breedte en hoogte in H; ax: het anker als deel van de celbreedte
  const STAAND = { w: 0.72, h: 1.12, ax: 0.5 };
  const reeks = (houding, n, stap) => Array.from({ length: n }, (_, i) => ({ houding, fase: i * (stap || 1) }));
  const BASIS = {
    staan: { kant: 'voor', b: [{ houding: null }], cel: STAAND },
    lopen: { kant: 'zij', b: reeks('lopen', 8), cel: STAAND },
    rennen: { kant: 'zij', b: reeks('rennen', 8), cel: STAAND },
    sluipen: { kant: 'zij', b: reeks('sp-sluipen', 4, 2), cel: STAAND },
    bukken: { kant: 'zij', b: [{ houding: 'sp-bukken', fase: 0, kop: -18 }], cel: { w: 0.86, h: 1.12, ax: 0.42 } },
    grijpen: { kant: 'zij', b: [{ houding: 'sp-grijpen', fase: 0, kop: -6 }, { houding: 'sp-grijpen', fase: 1, kop: -4 }], cel: { w: 0.86, h: 1.12, ax: 0.42 } },
    springen: { kant: 'zij', b: [{ houding: 'sp-springen', fase: 0, kop: -6 }, { houding: 'sp-springen', fase: 1, kop: 4 }], cel: { w: 0.72, h: 1.4, ax: 0.5 } },
    vallen: { kant: 'zij', b: [{ houding: 'sp-vallen', fase: 0, draai: 14, kop: 8 }, { houding: 'sp-vallen', fase: 1, draai: 38, kop: 14 },
      { houding: 'sp-vallen', fase: 2, draai: 66, kop: 18 }, { houding: 'sp-vallen', fase: 3, draai: 82, kop: 6 }], cel: { w: 1.6, h: 1.12, ax: 0.22 } },
    juichen: { kant: 'voor', b: [{ houding: 'sp-juichen' }, { houding: 'sp-juichen2', op: 16 }], cel: { w: 0.8, h: 1.42, ax: 0.5 } },
    balen: { kant: 'voor', b: [{ houding: 'sp-balen' }, { houding: 'sp-balen2' }], cel: STAAND },
  };
  const ALIAS = { zij: 'staan-zij', achter: 'staan-achter' };
  const STEMMINGEN = P.STEMMINGEN || ['rustig', 'blij', 'boos', 'gespannen', 'bang', 'pijn'];
  // naam → {basis, kant, b, cel, borst}
  function rijDef(naam) {
    if (naam === 'borst') return { naam, borst: true, kant: 'voor', b: STEMMINGEN.map((s) => ({ stemming: s })), cel: { w: 1, h: 1, ax: 0.5 } };
    const echt = ALIAS[naam] || naam;
    const m = /^([a-z]+)(?:-(voor|zij|achter))?$/.exec(echt);
    if (!m || !BASIS[m[1]]) return null;
    const B = BASIS[m[1]];
    return { naam, basis: m[1], kant: m[2] || B.kant, b: B.b, cel: B.cel };
  }
  // lijst van alle bekende rijnamen (voor tests en het overzicht)
  const RIJNAMEN = ['staan', 'zij', 'achter', 'borst'].concat(...Object.keys(BASIS).map((b) => [b, b + '-voor', b + '-zij', b + '-achter']))
    .filter((n, i, a) => a.indexOf(n) === i);
  // terug te lezen zoals voorheen: SPRITE_RIJEN[naam] = {houding, kant, n}
  const SPRITE_RIJEN = {};
  for (const n of RIJNAMEN) { const d = rijDef(n); SPRITE_RIJEN[n] = { houding: d.borst ? null : d.b[0].houding, kant: d.kant, n: d.b.length }; }

  /* ================================================================ tekenen op spritemaat ==== */
  const PADEN = new Map();
  function p2d(d) { let p = PADEN.get(d); if (!p) { if (PADEN.size > 6000) PADEN.clear(); p = new Path2D(d); PADEN.set(d, p); } return p; }
  const RGB = new Map();
  function rgba(hex, a) {
    let c = RGB.get(hex);
    if (!c) { const n = parseInt(hex.slice(1), 16); c = (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255); RGB.set(hex, c); }
    return 'rgba(' + c + ',' + a + ')';
  }
  // klein item (vlak, lijn, zacht ovaal); s = pixels per eenheid. Lijnen onder een halve pixel bestaan op deze maat niet.
  function klein(g, it, s) {
    if (it.t === 'f') {
      if (!(it.a > 0)) return;
      g.globalAlpha = it.a; g.fillStyle = it.c; g.fill(p2d(it.d)); g.globalAlpha = 1;
    } else if (it.t === 's') {
      const px = it.px != null ? it.px : (it.w || 0) * s;
      if (!(it.a > 0) || px < 0.45) return;
      // fijne lijnen worden op spritemaat iets breder en zachter (een plooi blijft een plooi, geen haar van een pixel)
      const w = Math.max(px, 0.8);
      g.globalAlpha = Math.min(1, it.a * Math.min(1, px / 0.8)); g.strokeStyle = it.c; g.lineWidth = w / s;
      g.lineCap = it.cap === 'butt' ? 'butt' : 'round'; g.lineJoin = 'round';
      if (it.dash) g.setLineDash(it.dash);
      g.stroke(p2d(it.d));
      if (it.dash) g.setLineDash([]);
      g.globalAlpha = 1;
    } else if (it.t === 'eg') {
      g.save(); g.translate(it.cx, it.cy); g.scale(1, it.ry / it.rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, it.rx);
      gr.addColorStop(0, rgba(it.c, it.a)); gr.addColorStop(0.55, rgba(it.c, it.a * 0.55)); gr.addColorStop(1, rgba(it.c, 0));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, it.rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  // Een vorm met de lichtregel, op spritemaat. Tonen van achteren naar voren: koel randlicht (de hele vorm), schaduw (verschoven
  // naar links, dus het randlicht blijft rechts als een smalle rand), licht (verschoven naar linksboven: de schaduwband rechtsonder
  // blijft), en de basis binnen een tweede knippad (verschoven naar rechtsonder): het licht blijft als band links en boven.
  // Banden hebben een ondergrens in pixels, anders verdwijnen ze op 96 px.
  function vorm(g, it, s) {
    const k = it.k, p = p2d(it.d), px = 1 / s, bb = it.bb;
    const opp = bb ? (bb[2] - bb[0]) * (bb[3] - bb[1]) * s * s : 999;
    if (it.lw) {
      // omtrek aan de schaduwkant dikker: dezelfde vorm in de lijnkleur, iets naar rechtsonder
      const lo = (it.lo || 0.6) * px;
      g.fillStyle = it.lc || k.l; g.translate(lo, lo * 0.8); g.fill(p); g.translate(-lo, -lo * 0.8);
    }
    if (opp < 26 || !k.s) {
      g.fillStyle = k.b; g.fill(p);
    } else {
      const sx = Math.max((it.sx || 0) * 1.4, 2 * px), sy = Math.max((it.sy || 0) * 1.4, 0.9 * px);
      const rw = it.rw > 0 ? Math.max(it.rw, 0.9 * px) : 0, hx = Math.max(it.hx || 0, 0.9 * px), hy = Math.max(it.hy || 0, 0.8 * px);
      g.save(); g.clip(p);
      if (rw) { g.fillStyle = k.r || k.h; g.fill(p); g.translate(-rw, -rw * 0.2); g.fillStyle = k.s; g.fill(p); g.translate(rw, rw * 0.2); }
      else { g.fillStyle = k.s; g.fill(p); }
      g.translate(-sx, -sy); g.fillStyle = k.w || k.h || k.b; g.fill(p); g.translate(sx, sy);
      g.save(); g.translate(hx, hy); g.clip(p); g.translate(-hx - sx, -hy - sy); g.fillStyle = k.b; g.fill(p); g.restore();
      if (it.in) for (const x of it.in) klein(g, x, s);
      g.restore();
    }
    if (it.lw) {
      g.strokeStyle = it.lc || k.l; g.lineWidth = Math.max(0.85, it.lw * 0.8) * px; g.lineJoin = 'round'; g.lineCap = 'round';
      g.stroke(it.lijnD != null ? p2d(it.lijnD) : p);
    }
  }
  // Dekkend maken (M2-MG vlucht, 12 dec): elke pixel van de figuur met minstens DEK dekking wordt helemaal dekkend; daaronder
  // schaalt de dekking mee (×255/DEK), zodat de rand zacht blijft. Zonder dit is een rennend lijf voor ±15 tot 30% halfdoorzichtig
  // (randen van dunne ledematen en de naden waar vlakken elkaar raken) en schijnt het decor door de romp.
  const DEK = 128;
  function dekkend(g, x, y, w, h) {
    if (!g.getImageData || !g.putImageData || w < 1 || h < 1) return;
    let im = null;
    try { im = g.getImageData(x, y, w, h); } catch (e) { return; }
    if (!im || !im.data) return;                     // een nepdoek zonder pixels (Node-tests): niets te doen
    const d = im.data;
    for (let i = 3; i < d.length; i += 4) { const a = d[i]; if (a !== 0 && a !== 255) d[i] = a >= DEK ? 255 : Math.round(a * 255 / DEK); }
    // een gaatje van één pixel tussen dekkende buren (een naad waar twee zachte randen elkaar net niet dekken): dicht, in de
    // kleur van de buren
    const r = w * 4;
    for (let yy = 1; yy < h - 1; yy++) {
      for (let xx = 1; xx < w - 1; xx++) {
        const i = yy * r + xx * 4;
        if (d[i + 3] === 255 || d[i - 4 + 3] !== 255 || d[i + 4 + 3] !== 255 || d[i - r + 3] !== 255 || d[i + r + 3] !== 255) continue;
        for (let k = 0; k < 3; k++) d[i + k] = (d[i - 4 + k] + d[i + 4 + k] + d[i - r + k] + d[i + r + k]) >> 2;
        d[i + 3] = 255;
      }
    }
    g.putImageData(im, x, y);
  }
  // De grondschaduw (halfdoorzichtig, zo hoort het) onder de dekkende figuur: plat op de vloer, ook bij vallen en een sprongetje.
  function grondschaduw(g, c, X, Y, l, sch, b) {
    g.save();
    g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
    g.globalCompositeOperation = 'destination-over';
    g.translate(X, Y);
    if (b.draai) {
      const rad = b.draai * Math.PI / 180, lang = 300 * sch * Math.sin(rad);
      const gs = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      gs.addColorStop(0, 'rgba(2,4,10,0.42)'); gs.addColorStop(1, 'rgba(2,4,10,0)');
      g.translate(lang * 0.5, 0); g.scale(Math.max(30 * sch, lang * 0.62), 7 * sch); g.fillStyle = gs; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
    } else {
      g.transform(sch, 0, 0, sch, -110 * sch, -386 * sch);
      for (const it of l.items) if (it.laag === 'grond') { if (it.t === 'v') vorm(g, it, sch); else if (it.t !== 'rg') klein(g, it, sch); }
    }
    g.restore();
  }
  // zonder grond: de grondschaduw van de lijst (draait anders mee bij vallen); die zet bouw() er zelf onder
  function tekenLijf(g, l, s, zonderGrond) {
    for (const it of l.items) {
      if (zonderGrond && it.laag === 'grond') continue;
      if (it.t === 'v') vorm(g, it, s); else if (it.t !== 'rg') klein(g, it, s);
    }
  }

  /* ================================================================ een blad bouwen ==== */
  function testAan(spec) { const t = P.testkleding; return t && t.sleutel === spec.sleutel && t.aan ? t.aan : null; }
  function voorbereid(x, opties) {
    const o = opties || {};
    const spec = x && x.soort === 'spec' ? x : P.spec(x);
    const H = Math.max(48, Math.min(384, Math.round(o.H || 192)));
    const gevraagd = Array.isArray(o.rijen) && o.rijen.length ? o.rijen : ['staan', 'zij', 'lopen'];
    const rijen = gevraagd.filter((r, i) => rijDef(r) && gevraagd.indexOf(r) === i);
    const aan = o.aan || testAan(spec) || P.basisKleding(spec);
    return { spec, H, rijen, aan, sleutel: bladSleutel(spec, aan, H, rijen) };
  }
  function bladSleutel(spec, aan, H, rijen) {
    return ['sp', P.TEKENAAR_VERSIE, SPRITE_VERSIE, spec.sleutel, JSON.stringify(aan), 'H' + H, rijen.join(',')].join('|');
  }

  // De bouw als reeks stappen (één beeld per stap), zodat vooraf hem in stukjes kan doen en spritesNu hem in één keer.
  function* bouw(v) {
    const t0 = nu();
    const { spec, H, rijen, aan } = v;
    const sch = H / 360;                         // pixels per eenheid (een mens van 1,80 m is H hoog met haar en marge)
    const lodLijf = H < 128 ? 'laag' : 'midden';
    // cellen: in de volgorde van de rijen, planken van links naar rechts tot 2048 breed
    const cellen = [];
    for (const r of rijen) {
      const d = rijDef(r);
      d.b.forEach((b, i) => cellen.push({ naam: r + ':' + i, d, b, w: Math.ceil(d.cel.w * H), h: Math.ceil(d.cel.h * H) }));
    }
    let x = 0, y = 0, plank = 0, breed = 0;
    for (const c of cellen) {
      if (x + c.w > 2048 && x > 0) { x = 0; y += plank; plank = 0; }
      c.x = x; c.y = y; x += c.w; plank = Math.max(plank, c.h); breed = Math.max(breed, x);
    }
    const doek = maakDoek(Math.max(1, breed), Math.max(1, y + plank)), g = doek.getContext('2d', { willReadFrequently: true });
    const beelden = {};
    const schaduwen = [];
    // het hoofd per aanzicht één keer, op volle kwaliteit (achter- en voorstuk apart: lang haar valt achter de schouders)
    const HOOFD = {};
    const hoofdVan = (kant) => {
      if (HOOFD[kant]) return HOOFD[kant];
      const l = P.lijst(spec, { beeld: 'heel', maat: Math.round(430 * sch), aan, kant, houding: 'recht', deel: 'hoofd' });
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
    for (const c of cellen) {
      const ax = Math.round(c.d.cel.ax * c.w), ay = c.h - Math.round(0.04 * H);
      beelden[c.naam] = { x: c.x, y: c.y, w: c.w, h: c.h, ax, ay };
      if (c.d.borst) {
        // borstbeeld: de hele buste in één keer (gezicht met de stemming), volle kwaliteit
        const stm = c.b.stemming;
        const l = P.lijst(spec, { beeld: 'buste', maat: c.h, aan, stemming: stm });
        P.naarCanvas(g, l, { x: c.x, y: c.y, breedte: c.w, hoogte: c.h });
        beelden['borst:' + stm] = beelden[c.naam];
        beelden[c.naam].stemming = stm;
        yield c.naam;
        continue;
      }
      const kant = c.d.kant, b = c.b;
      const l = P.lijst(spec, { beeld: 'heel', maat: Math.round(430 * sch), aan, kant, houding: b.houding || undefined,
        fase: b.houding ? (b.fase || 0) : undefined, lod: lodLijf, deel: 'lijf' });
      const hd = hoofdVan(kant);
      const X = c.x + ax, Y = c.y + ay;
      g.save();
      g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
      // het hele beeld om het anker draaien (vallen) en omhoog (sprongetje); de grondschaduw komt er pas na dekkend() onder
      g.translate(X, Y);
      if (b.draai) {
        // draaien om de voeten en het lijf op de vloer leggen
        const rad = b.draai * Math.PI / 180;
        g.translate(0, -Math.sin(rad) * 26 * sch);
        g.rotate(rad);
      }
      if (b.op) g.translate(0, -b.op * sch);
      const rotKop = b.kop != null ? hd.rot + b.kop * Math.PI / 180 : l.rotHoofd;
      const plaatsHoofd = (deel) => {
        if (!deel) return;
        // scherp: zonder draaiing op hele pixels (geen halve-pixelvervaging van het gezicht), met draaiing de beste resampling
        const hoek = rotKop - hd.rot, nx = (l.nek[0] - 110) * sch, ny = (l.nek[1] - 386) * sch;
        const dx = (deel.x0 - hd.nek[0]) * sch, dy = (deel.y0 - hd.nek[1]) * sch;
        g.save();
        if (Math.abs(hoek) < 0.012 && !b.draai) g.drawImage(deel.d, Math.round(X + nx + dx) - X, Math.round(Y - (b.op || 0) * sch + ny + dy) - Y + (b.op || 0) * sch);
        else { g.imageSmoothingQuality = 'high'; g.translate(nx, ny); g.rotate(hoek); g.drawImage(deel.d, dx, dy); }
        g.restore();
      };
      plaatsHoofd(hd.delen[0]);
      g.save(); g.transform(sch, 0, 0, sch, -110 * sch, -386 * sch);
      tekenLijf(g, l, sch, true);
      g.restore();
      plaatsHoofd(hd.delen[1]);
      // één zacht verloop over de figuur: warm licht linksboven, koel en iets donkerder rechtsonder (stijlregel 3)
      const gr = g.createLinearGradient(-44 * sch, -330 * sch, 50 * sch, -20 * sch);
      gr.addColorStop(0, 'rgba(255,224,176,0.10)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(12,18,40,0.16)');
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(-c.w, -c.h * 1.5, c.w * 2, c.h * 2); g.globalCompositeOperation = 'source-over';
      g.restore();
      schaduwen.push([c, X, Y, l, b]);
      beelden[c.naam].p = punten(l, ax, ay, sch, b);
      yield c.naam;
    }
    // dekkend binnen de omtrek, in één keer voor het hele blad: de naden tussen vlakken en dunne ledematen worden niet
    // halfdoorzichtig (anders schijnt het decor door de romp); alleen de buitenste randpixels blijven zacht. Daarna de
    // grondschaduwen eronder.
    dekkend(g, 0, 0, doek.width, doek.height);
    for (const [c, X, Y, l, b] of schaduwen) grondschaduw(g, c, X, Y, l, sch, b);
    for (const kant of Object.keys(HOOFD)) for (const d of HOOFD[kant].delen) if (d) { d.d.width = 1; d.d.height = 1; }
    return { doek, beelden, sleutel: spec.sleutel + '|H' + H + '|' + rijen.join(','), H, ms: nu() - t0 };
  }
  // punten in het beeld (pixels in de cel): hoofd en handen, voor raakzones en wat de hand vasthoudt
  function punten(l, ax, ay, sch, b) {
    if (b.draai || !l.anker) return null;
    const P2 = (p) => (p ? [Math.round(ax + (p[0] - 110) * sch), Math.round(ay + (p[1] - 386) * sch - (b.op || 0) * sch)] : null);
    const a = l.anker;
    return { hoofd: P2(a.kruin), nek: P2(a.nek), handL: a.hand ? P2(a.hand.l) : null, handR: a.hand ? P2(a.hand.r) : null };
  }

  function spritesNu(x, opties) {
    const v = voorbereid(x, opties);
    const it = bouw(v);
    let r = it.next();
    while (!r.done) r = it.next();
    stats.nu++; stats.msNu += r.value.ms;          // spritesNu (anderen in een spel, of meteen): telt apart van de opslag
    return r.value;
  }

  /* ================================================================ tussenopslag ==== */
  const telefoon = () => { try { return !!(wortel.matchMedia && wortel.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } };
  const MAX_BYTES = () => (telefoon() ? 8 : 16) * 1024 * 1024;
  const bladen = new Map();          // sleutel → {bitmap, beelden, H, rijen, spec, aanSl, bytes, ms}
  const bezig = new Map();           // sleutel → {gen, v, belofte, stappen}
  const stats = { gebouwd: 0, uitOpslag: 0, uitSchijf: 0, vooraf: 0, msBouwen: 0, kopie: 0, nu: 0, msNu: 0 };
  let bytes = 0;
  function bewaar(sl, item) {
    if (bladen.has(sl)) vrij(sl);
    item.sl = sl;
    bladen.set(sl, item); bytes += item.bytes;
    while (bytes > MAX_BYTES() && bladen.size > 1) vrij(bladen.keys().next().value);
  }
  function vrij(sl) {
    const v = bladen.get(sl); if (!v) return;
    bladen.delete(sl); bytes -= v.bytes;
    if (v.bitmap && v.bitmap.close) v.bitmap.close(); else if (v.bitmap) { v.bitmap.width = 1; v.bitmap.height = 1; }
  }
  // een blad dat dit verzoek kan bedienen: zelfde persoon en kleding, H ≤ H' ≤ 1,34 H, alle gevraagde rijen
  function zoek(v) {
    const ex = bladen.get(v.sleutel); if (ex) return ex;
    const kern = ['sp', P.TEKENAAR_VERSIE, SPRITE_VERSIE, v.spec.sleutel, JSON.stringify(v.aan)].join('|') + '|';
    for (const [sl, b] of bladen) {
      if (sl.indexOf(kern) !== 0 || b.H < v.H || b.H > v.H * 1.34) continue;
      if (v.rijen.every((r) => b.rijen.includes(r))) return b;
    }
    return null;
  }
  function zoekBezig(v) {
    if (bezig.has(v.sleutel)) return bezig.get(v.sleutel);
    for (const b of bezig.values()) {
      if (b.v.spec.sleutel !== v.spec.sleutel || JSON.stringify(b.v.aan) !== JSON.stringify(v.aan)) continue;
      if (b.v.H >= v.H && b.v.H <= v.H * 1.34 && v.rijen.every((r) => b.v.rijen.includes(r))) return b;
    }
    return null;
  }
  const naarBitmap = (bron) => (typeof createImageBitmap === 'function' ? createImageBitmap(bron) : Promise.resolve(bron));
  // een eigen kopie voor de aanvrager: die mag hem sluiten zonder dat de opslag hem kwijt is
  function kopie(b) {
    stats.kopie++;
    const uit = (bm) => ({ bitmap: bm, beelden: b.beelden, sleutel: b.sleutel, H: b.H, ms: b.ms, bron: b.bron });
    if (typeof createImageBitmap !== 'function' || !(b.bitmap && b.bitmap.close)) return Promise.resolve(uit(b.bitmap));
    return createImageBitmap(b.bitmap).then(uit);
  }
  // een af gebouwd blad in de opslag (bitmap), daarna in rustige tijd als PNG naar de schijf
  function opslaan(v, r, bron) {
    return naarBitmap(r.doek).then((bm) => {
      const item = { bitmap: bm, beelden: r.beelden, H: r.H, rijen: v.rijen.slice(), sleutel: r.sleutel, ms: r.ms, bron,
        bytes: r.doek.width * r.doek.height * 4 };
      bewaar(v.sleutel, item);
      if (bm !== r.doek) {
        const B = P._beeld;
        if (B && P.schijf && bron !== 'schijf') B.inRust(() => P.schijf.schrijf(v.sleutel, r.doek, { beelden: r.beelden, H: r.H, rijen: v.rijen, ms: r.ms })
          .then(() => { r.doek.width = 1; r.doek.height = 1; }));
      }
      return item;
    });
  }
  function maakBezig(v) {
    const b = { v, gen: bouw(v), klaar: null, stappen: 0 };
    b.belofte = new Promise((ok, mis) => { b.ok = ok; b.mis = mis; });
    bezig.set(v.sleutel, b);
    return b;
  }
  // de rest van een lopende bouw in één keer afmaken (het spel wacht erop)
  function afmaken(b) {
    if (b.klaar) return b.belofte;
    try {
      let r = b.gen.next(); b.stappen++;
      while (!r.done) { r = b.gen.next(); b.stappen++; }
      b.klaar = r.value; stats.gebouwd++; stats.msBouwen += r.value.ms;
      opslaan(b.v, r.value, b.bron || 'gebouwd').then((it) => { bezig.delete(b.v.sleutel); b.ok(it); }, (e) => { bezig.delete(b.v.sleutel); b.mis(e); });
    } catch (e) { bezig.delete(b.v.sleutel); b.mis(e); }
    return b.belofte;
  }

  function sprites(x, opties) {
    let v;
    try { v = voorbereid(x, opties); } catch (e) { return Promise.reject(e); }
    const er = zoek(v);
    if (er) { stats.uitOpslag++; bladen.delete(er.sl); bladen.set(er.sl, er); return kopie(er); }
    const lopend = zoekBezig(v);
    if (lopend) return afmaken(lopend).then(kopie);
    const b = maakBezig(v);
    // eerst de schijf (PNG, decoderen buiten de hoofddraad); anders meteen bouwen
    const schijf = P.schijf && typeof indexedDB !== 'undefined' ? P.schijf.lees(v.sleutel) : Promise.resolve(null);
    return schijf.then((s) => {
      if (b.klaar) return b.belofte;
      if (!s || !s.meta) return afmaken(b);
      return naarBitmap(s.blob).then((bm) => {
        if (b.klaar) return b.belofte;
        b.klaar = true; stats.uitSchijf++;
        const item = { bitmap: bm, beelden: s.meta.beelden, H: s.meta.H, rijen: s.meta.rijen, sleutel: v.spec.sleutel + '|H' + s.meta.H + '|' + s.meta.rijen.join(','),
          ms: 0, bron: 'schijf', bytes: (bm.width || 1) * (bm.height || 1) * 4 };
        bewaar(v.sleutel, item); bezig.delete(v.sleutel); b.ok(item);
        return item;
      }, () => afmaken(b));
    }, () => afmaken(b)).then(kopie);
  }

  /* ================================================================ vooraf (klusblad) ==== */
  // De maat zoals het raamwerk hem straks uitrekent (mg-doek: het veld is het venster min de spelbalk, dpr ≤ 1,5).
  function planVan(spel) {
    if (spel && typeof spel === 'object') return spel;
    const def = wortel.MG && typeof wortel.MG.def === 'function' ? wortel.MG.def(spel) : null;
    const tabel = ((wortel.OW || {}).mg || {}).persoonInSpel;
    const rij = tabel && tabel.SPELLEN ? tabel.SPELLEN[spel] : null;
    if (def && def.persoon) return { rijen: def.persoon.rijen, hoogte: def.persoon.hoogte, doek: def.doek };
    if (rij && rij.jij) return { rijen: rij.jij.rijen, hoogte: rij.jij.hoogte, doek: rij.doek ? { breed: rij.doek[0], hoog: rij.doek[1] } : null };
    return null;
  }
  function geschatteH(plan) {
    const d = plan.doek && plan.doek.breed ? plan.doek : { breed: 360, hoog: 640 };
    const vb = wortel.innerWidth || d.breed, vh = Math.max(1, (wortel.innerHeight || d.hoog) - 52);
    const s = Math.max(0.01, Math.min(vb / d.breed, vh / d.hoog));
    const css = Math.max(1, Math.round(d.breed * s)) / d.breed;
    const zuinig = !!(wortel.S && wortel.S.inst && wortel.S.inst.zuinig);
    const dpr = zuinig ? 1 : Math.min(wortel.devicePixelRatio || 1, 1.5);
    return spriteMaat(plan.hoogte * css, 1, dpr);
  }
  function eigenPersoon() {
    const c = wortel.S && wortel.S.profiel ? wortel.S.profiel.char : null;
    return P.spec(c && typeof c === 'object' ? c : {});
  }
  // de kleding uit de kast van de server, net als het raamwerk (mg-kern kledingNu): anders past het blad niet bij het spel
  function eigenKleding() {
    try { const S = wortel.OW && wortel.OW.schil; return S && typeof S.kleding === 'function' ? S.kleding() || undefined : undefined; } catch (e) { return undefined; }
  }
  // In stukjes: één beeld per taak (onder 16 ms), tot het af is; vraagt het spel er eerder om, dan maakt sprites() het af.
  function vooraf(spel, opties) {
    const plan = planVan(spel);
    if (!plan) return Promise.resolve(null);
    const o = opties || {};
    let v;
    try { v = voorbereid(o.spec || eigenPersoon(), { H: o.H || geschatteH(plan), rijen: plan.rijen, aan: o.aan || (o.spec ? undefined : eigenKleding()) }); } catch (e) { return Promise.resolve(null); }
    const er = zoek(v); if (er) return Promise.resolve(er);
    const lopend = zoekBezig(v); if (lopend) return lopend.belofte;
    stats.vooraf++;
    const b = maakBezig(v); b.bron = 'vooraf';
    const naTaak = P._beeld ? P._beeld.naTaak : (f) => setTimeout(f, 0);
    const stap = () => {
      if (b.klaar) return;
      if (wortel.MG && wortel.MG.bezig && !(wortel.MG.huidig && wortel.MG.huidig.fase === 'uitleg')) { setTimeout(stap, 500); return; }
      try {
        const t0 = nu();
        let r;
        do { r = b.gen.next(); b.stappen++; } while (!r.done && nu() - t0 < 6);
        if (r.done) {
          b.klaar = r.value; stats.gebouwd++; stats.msBouwen += r.value.ms;
          opslaan(v, r.value, 'vooraf').then((it) => { bezig.delete(v.sleutel); b.ok(it); }, (e) => { bezig.delete(v.sleutel); b.mis(e); });
        } else naTaak(stap);
      } catch (e) { bezig.delete(v.sleutel); b.mis(e); }
    };
    // eerst kijken of de schijf hem heeft
    const schijf = P.schijf && typeof indexedDB !== 'undefined' ? P.schijf.lees(v.sleutel) : Promise.resolve(null);
    schijf.then((s) => {
      if (b.klaar) return;
      if (!s || !s.meta) return naTaak(stap);
      naarBitmap(s.blob).then((bm) => {
        if (b.klaar) return;
        b.klaar = true; stats.uitSchijf++;
        const item = { bitmap: bm, beelden: s.meta.beelden, H: s.meta.H, rijen: s.meta.rijen, sleutel: v.spec.sleutel + '|H' + s.meta.H + '|' + s.meta.rijen.join(','),
          ms: 0, bron: 'schijf', bytes: (bm.width || 1) * (bm.height || 1) * 4 };
        bewaar(v.sleutel, item); bezig.delete(v.sleutel); b.ok(item);
      }, () => naTaak(stap));
    }, () => naTaak(stap));
    return b.belofte;
  }
  // Tot het klusblad zelf vooraf() aanroept (overleg minigames): een tik op een klusrij start de bouw van dat spel, na de tik.
  if (typeof document !== 'undefined' && document.addEventListener && !wortel.__owSpriteVooraf) {
    wortel.__owSpriteVooraf = true;
    document.addEventListener('pointerdown', (e) => {
      const rijEl = e.target && e.target.closest ? e.target.closest('.klus-lijst [data-k]') : null;
      if (!rijEl) return;
      const id = rijEl.getAttribute('data-k');
      setTimeout(() => {
        try {
          const R = wortel.OW && wortel.OW.regels, k = R && R.misdaden && R.misdaden.klus ? R.misdaden.klus(id) : null;
          if (k && k.spel) vooraf(k.spel);
        } catch (err) { /* geen klus, geen bouw */ }
      }, 0);
    }, { capture: true, passive: true });
  }

  const spriteOpslag = {
    MAX_BYTES, SPRITE_VERSIE,
    stats: () => Object.assign({ bladen: bladen.size, bytes, bezig: bezig.size }, stats),
    leeg() { for (const sl of [...bladen.keys()]) vrij(sl); },
    heeft: (x, opties) => !!zoek(voorbereid(x, opties)),
  };

  Object.assign(P, { sprites, spritesNu, spriteMaat, vooraf, spriteOpslag, SPRITE_RIJEN, SPRITE_RIJNAMEN: RIJNAMEN, spriteRij: rijDef,
    LOPEN: (P.houding || {}).CYCLI ? P.houding.CYCLI.lopen : null, _sprites: { registreerHoudingen, SP_CYCLI, SP_HOUDINGEN, geschatteH, planVan } });
}(typeof globalThis !== 'undefined' ? globalThis : this));
