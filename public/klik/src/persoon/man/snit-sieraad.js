/* De man: sieraden en wat om de hals zit (PC8). Plekken mond (grills), oor, nek (kettingen, dassen, sjaals), pols (horloges,
 * armbanden) en ring. Van voren en van opzij, op de ankers van de man (man-lijf.js), nooit op vaste maten van het lijf.
 *
 * Elk stuk meldt zich per catalogus-id bij het register van PC5:  Man.snit(id, { plek, laag, voor(ctx, m, stuk), zij(ctx, m, stuk), groot })
 *   m      de context van de tekenaar (m.a ankers van dit aanzicht, m.L, m.trap, m.huid, m.fijn = apparaatpixels per eenheid)
 *   stuk   uit Catalogus.stukken: { id, variant, c: {id, c} , c2 }. Het metaal volgt uit de variant (goud, rose, zilver, staal, platina, zwart).
 *   groot  tekent het stuk los en groot voor de winkel en Uitrusting, in een vak van 100 bij 100 eenheden rond (0, 0).
 * Bestaat het register nog niet, dan wachten de stukken in Man._snitWacht. Man.sieraad geeft het gereedschap (metaal, glinstering,
 * ketting) ook aan snit-hoofd.js (gouden montuur, gouden rand van de snapback).
 *
 * Metaal: een lichte kant (linksboven), een donkere kant en één fel lichtpunt; stenen zijn kleine facetten met een wit punt.
 * Klein blijft leesbaar: lijnen hebben een ondergrens in schermpixels, zodat een kettinkje op 150 px nog een draad is en een
 * horloge op 48 px nog een lichtpuntje geeft.
 * Geen religieuze tekens, geen merken, geen logo's: hangers zijn een plaatje, een munt, een medaillon, een slot en hondenpenningen.
 */
(function (wortel) {
  'use strict';
  const Man = wortel.OW.Man;
  const K = Man.k;
  const { mix, rgba, donker, licht, tonen, glad, ellips, lijnPad, zachtVlak, zachtLijn, omtrek, lijn, vlak, vorm } = K;

  /* ================================================================ register ==== */
  const DEFS = {};
  // Het register roept voor/zij/arm aan als fn.call(def, ctx, m, stuk, s). Hier krijgt elke tekenfunctie (ctx, m, stuk, def, s), met
  // def het eigen stuk (id) als de tabel het kent, anders de standaard van de snitnaam (bv. 'ketting' → dunketting).
  function meld(id, def, tabel) {
    def.id = def.std || id;
    const eigen = (stuk) => (tabel && stuk && tabel[stuk.id] && DEFS[stuk.id]) || def;
    const uit = { plek: def.plek, naam: id };
    for (const k of Object.keys(def)) {
      const v = def[k];
      uit[k] = typeof v === 'function' && k !== 'eerst' ? function (ctx, m, stuk, s) { return v(ctx, m, stuk || { id }, eigen(stuk), s); } : v;
    }
    if (typeof def.eerst === 'function') uit.eerst = function (ctx, m, stuk) { return def.eerst(ctx, m, stuk, eigen(stuk)); };
    if (!tabel || tabel[id]) DEFS[id] = def;
    def.snit = uit;
    if (typeof Man.snit === 'function') Man.snit(id, uit);
    else (Man._snitWacht = Man._snitWacht || []).push([id, uit]);
    return uit;
  }
  // ankers van het aanzicht waarin getekend wordt
  const kantVan = (m) => (m && m.kant === 'zij' ? 'zij' : 'voor');
  const A = (m) => (m.a && (m.a.kant || kantVan(m)) === kantVan(m) && m.a.b ? m.a : Man.ankers(m.L || m.trap || 1, kantVan(m)));
  const oudVan = (m) => (Man.hoofdOud ? Man.hoofdOud(m) : { nek: (m.L && m.L.nek) || 23, hang: 0, kaak: 30, plooi: 0.5 });
  // minstens `px` schermpixels breed
  const minW = (m, w, px) => Math.max(w, (px || 0.8) / Math.max(0.05, m.fijn || 1));

  /* ================================================================ metaal en stenen ==== */
  const METAAL = {
    goud: { l: '#f7df92', b: '#c99a3c', s: '#7f5a19', d: '#3e290a', g: '#fffbe8' },
    rose: { l: '#f6c8ac', b: '#c4876a', s: '#7c4732', d: '#3c1f14', g: '#fff4ee' },
    zilver: { l: '#f2f4f6', b: '#aab0b7', s: '#5f656d', d: '#2d3137', g: '#ffffff' },
    platina: { l: '#f5f4f0', b: '#b9b8b2', s: '#73736e', d: '#363633', g: '#ffffff' },
    staal: { l: '#d3d8dd', b: '#878e96', s: '#4b5158', d: '#23272c', g: '#ffffff' },
    zwart: { l: '#73767d', b: '#303237', s: '#18191c', d: '#09090b', g: '#dfe3e8' },
  };
  for (const k of Object.keys(METAAL)) METAAL[k].k = METAAL[k].d;
  // het metaal van een stuk: uit de variant (zwart-staal, goud-met-onyx, platina ...), anders de kleur
  function metaalVan(stuk, std) {
    const v = String((stuk && stuk.variant) || '') + ' ' + String((stuk && stuk.c && stuk.c.id) || '');
    if (/zwart-staal|mat-zwart|^zwart\b/.test(v)) return METAAL.zwart;
    if (/platina/.test(v)) return METAAL.platina;
    if (/rose/.test(v)) return METAAL.rose;
    if (/goud/.test(v)) return METAAL.goud;
    if (/zilver/.test(v)) return METAAL.zilver;
    if (/staal/.test(v)) return METAAL.staal;
    if (/antraciet/.test(v)) return { l: '#7d8087', b: '#45484e', s: '#25272b', d: '#101113', g: '#cfd3d8', k: '#101113' };
    return METAAL[std || 'goud'];
  }
  // stoffen en leer van bandjes en dassen: ingetogen (iets donkerder en grijzer dan het palet)
  const STOF = { zwart: '#1d1d20', antraciet: '#383b40', grijs: '#6f7277', lichtgrijs: '#a9abae', wit: '#e2e0da', marine: '#1f283d',
    bordeaux: '#521c26', olijf: '#4d5130', kameel: '#94784f', bruin: '#4e3423', cognac: '#7f4b27', rood: '#8a2529', staalblauw: '#435b70',
    room: '#d9cfb8' };
  function stofKleur(c, std) {
    if (!c) return std;
    if (STOF[c.id]) return STOF[c.id];
    return c.c ? K.verzadig(donker(c.c, 0.12), 0.8) : std;
  }

  // Een vorm in metaal: verloop van licht linksboven naar donker rechtsonder met een harde kern (metaal heeft weinig middentonen).
  function metaalVorm(ctx, p, T, o) {
    o = o || {};
    const bb = p.bb || [-1, -1, 1, 1];
    const dx = bb[2] - bb[0], dy = bb[3] - bb[1];
    ctx.save(); ctx.clip(p);
    const h = o.hoek == null ? 0.9 : o.hoek;                      // richting van het verloop (rad), licht van linksboven
    const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2, r = Math.max(dx, dy) * 0.6 + 0.5;
    const gr = ctx.createLinearGradient(cx - Math.cos(h) * r, cy - Math.sin(h) * r, cx + Math.cos(h) * r, cy + Math.sin(h) * r);
    gr.addColorStop(0, T.l); gr.addColorStop(0.3, T.b); gr.addColorStop(0.5, T.s); gr.addColorStop(0.62, T.b);
    gr.addColorStop(0.85, T.s); gr.addColorStop(1, T.d);
    ctx.fillStyle = gr; ctx.fill(p);
    if (o.binnen) o.binnen(ctx, T);
    ctx.restore();
    if (o.lijn !== 0) omtrek(ctx, p, T.d, o.lijn || 0.7, o.lijnA == null ? 0.8 : o.lijnA);
  }
  // Eén fel lichtpunt: een kern en een zachte gloed; op groot formaat een klein kruisje. r in eenheden, minstens px schermpixels.
  function glinster(ctx, m, x, y, r, T, sterk) {
    const f = Math.max(0.05, m.fijn || 1), rr = Math.max(r, 1.1 / f), a = sterk == null ? 1 : sterk;
    zachtVlak(ctx, ellips(x, y, rr * 1.8, rr * 1.8), T.g || '#ffffff', 0.3 * a, rr * 1.3);
    vlak(ctx, ellips(x, y, rr * 0.7, rr * 0.7), '#ffffff', 0.95 * a);
    if (f * r > 2.2) {
      const l = Math.min(rr * 3, 6 / f + rr);
      ctx.save(); ctx.globalAlpha *= 0.7 * a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(0.12, 0.6 / f); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - l, y); ctx.lineTo(x + l, y); ctx.moveTo(x, y - l); ctx.lineTo(x, y + l); ctx.stroke(); ctx.restore();
    }
  }
  // Een geslepen steen (diamant, onyx, zwarte diamant): facetten als driehoekjes met een wit punt. kleur 'wit' of 'zwart'.
  function steen(ctx, m, x, y, r, kleur, zaad) {
    const wit = kleur !== 'zwart';
    const b = wit ? '#d9e4ee' : '#15161a', d = wit ? '#7d8fa3' : '#000000', l = wit ? '#ffffff' : '#7b828c';
    vlak(ctx, ellips(x, y, r, r), d);
    const f = (m.fijn || 1) * r;
    if (f > 1.6) {
      const n = 8;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 + (zaad || 0), a1 = ((i + 1) / n) * Math.PI * 2 + (zaad || 0);
        const p = new Path2D(); p.moveTo(x, y); p.lineTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r); p.lineTo(x + Math.cos(a1) * r, y + Math.sin(a1) * r); p.closePath();
        const h = (Math.cos((a0 + a1) / 2 + 2.4) + 1) / 2;       // facetten naar linksboven lichter
        vlak(ctx, p, mix(d, i % 2 ? b : l, 0.25 + h * 0.6));
      }
      vlak(ctx, ellips(x, y, r * 0.45, r * 0.45), wit ? '#eef5fb' : '#24262c');
    } else vlak(ctx, ellips(x, y, r * 0.8, r * 0.8), b);
    vlak(ctx, ellips(x - r * 0.3, y - r * 0.3, r * 0.28, r * 0.28), '#ffffff', wit ? 0.95 : 0.6);
  }
  // Pavé: een vlak vol kleine stenen (binnen het knippad p), met een paar felle punten.
  function pave(ctx, m, p, bb, r, zaad) {
    const rnd = K.rng(zaad || 7);
    ctx.save(); ctx.clip(p);
    vlak(ctx, p, '#8796a6');
    const f = m.fijn || 1;
    if (f * r > 0.9) {
      for (let y = bb[1] + r; y < bb[3] + r; y += r * 1.7) for (let x = bb[0] + ((y / (r * 1.7)) % 2 ? r : 0); x < bb[2] + r; x += r * 2) {
        const h = rnd();
        vlak(ctx, ellips(x, y, r * 0.95, r * 0.95), mix('#6f8092', '#f4f8fc', h * 0.8 + 0.1));
        if (f * r > 1.5) vlak(ctx, ellips(x - r * 0.3, y - r * 0.3, r * 0.3, r * 0.3), '#ffffff', 0.5 + h * 0.5);
      }
    } else {
      const g = ctx.createLinearGradient(bb[0], bb[1], bb[2], bb[3]);
      g.addColorStop(0, '#f6faff'); g.addColorStop(0.5, '#a9b6c4'); g.addColorStop(1, '#5f6e7e');
      ctx.fillStyle = g; ctx.fill(p);
    }
    ctx.restore();
  }

  /* ================================================================ kettingen ==== */
  // Punten langs een kromme (polylijn) op gelijke afstand: [x, y, hoek].
  function langs(pts, stap) {
    const uit = [];
    let rest = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!l) continue;
      const h = Math.atan2(b[1] - a[1], b[0] - a[0]);
      let t = rest;
      while (t <= l) { uit.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l, h]); t += stap; }
      rest = t - l;
    }
    return uit;
  }
  // De boog van een ketting van voren: van de zijkant van de hals (bovenaan loodrecht, over het sleutelbeen) naar het laagste punt.
  // o.top y bij de hals, o.diep laagste punt, o.wijd halve breedte bovenaan, o.zwaar 0..1 (zwaarder = platter onderin)
  function boogVoor(o) {
    const pts = [], n = 40;
    for (let i = 0; i <= n; i++) {
      const t = -1 + 2 * i / n, th = t * Math.PI / 2;
      const x = Math.sin(th) * o.wijd * (1 - (o.zwaar || 0) * 0.08 * Math.cos(th));
      let v = Math.cos(th);
      v = Math.pow(v, 1 - (o.zwaar || 0) * 0.35);
      pts.push([x, o.top + (o.diep - o.top) * v]);
    }
    return pts;
  }
  // Van opzij (hij kijkt naar links): van de nek (achter) schuin naar de borst (voor). Het lijf van opzij volgt rompZijPad (PC5).
  function boogZij(m, a, o) {
    const L = m.L || {}, buik = L.buik || 0;
    const voor = (y) => -24 - (y - 120) * 0.36 - buik * 2;       // voorkant van borst en kraag op hoogte y
    const yb = o.diep;
    return [[6, o.top - 1], [-4, o.top + 6], [-14, o.top + 13], [voor(yb - 14) - 1, yb - 10], [voor(yb) - 1.5, yb]];
  }
  // Schaduw van de ketting op wat eronder ligt: iets naar rechtsonder.
  function kettingSchaduw(ctx, m, pts, w) {
    zachtLijn(ctx, lijnPad(pts.map((q) => [q[0] + w * 0.5, q[1] + w * 0.9])), '#000000', 0.38, w * 1.4, w * 1.2);
  }
  // Teken de schakels langs de kromme. soort: kabel (fijn), schakel (open ovale schakels), cubaans (plat, breed), bol (balletjes)
  function schakels(ctx, m, pts, T, soort, w) {
    const f = m.fijn || 1, ww = minW(m, w, soort === 'kabel' ? 0.75 : 1);
    const pad = lijnPad(pts);
    kettingSchaduw(ctx, m, pts, ww);
    // onderlaag: de draad in het donker, dan een lichte rug (zo leest hij als metaal, ook als de schakels te klein zijn)
    lijn(ctx, pad, T.d, ww * (soort === 'cubaans' ? 1.15 : 1.25), 0.95);
    if (soort === 'cubaans') {
      lijn(ctx, pad, T.s, ww * 0.95, 1);
      lijn(ctx, K.verschoven(pad, -ww * 0.12, -ww * 0.16), T.b, ww * 0.6, 1);
      if (f * w > 1.6) {
        // platte schakels: schuine facetten, om en om licht en donker
        const st = langs(pts, w * 0.62);
        ctx.save(); ctx.lineCap = 'butt';
        st.forEach((q, i) => {
          const h = q[2] + 0.75, c = Math.cos(h) * w * 0.48, s = Math.sin(h) * w * 0.48;
          ctx.strokeStyle = i % 2 ? T.l : T.d; ctx.globalAlpha = i % 2 ? 0.75 : 0.6; ctx.lineWidth = Math.max(0.15, w * 0.16);
          ctx.beginPath(); ctx.moveTo(q[0] - c, q[1] - s); ctx.lineTo(q[0] + c, q[1] + s); ctx.stroke();
        });
        ctx.restore();
      } else lijn(ctx, K.verschoven(pad, -ww * 0.15, -ww * 0.2), T.l, ww * 0.3, 0.8);
      return;
    }
    if (soort === 'bol') {
      if (f * w > 1.4) for (const q of langs(pts, w * 1.5)) { vlak(ctx, ellips(q[0], q[1], w * 0.62, w * 0.62), T.s); vlak(ctx, ellips(q[0] - w * 0.18, q[1] - w * 0.2, w * 0.3, w * 0.3), T.l); }
      else lijn(ctx, pad, T.b, ww * 0.6, 1);
      return;
    }
    lijn(ctx, pad, T.b, ww * 0.7, 1);
    if (f * w > 1.3) {
      // losse schakels: om en om plat (een ovaal ringetje) en op de kant (een streepje)
      const lang = soort === 'schakel' ? w * 1.8 : w * 1.5;
      const st = langs(pts, lang * 0.78);
      st.forEach((q, i) => {
        ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(q[2]);
        if (i % 2) {
          const o = ellips(0, 0, lang * 0.55, w * 0.55);
          lijn(ctx, o, T.d, w * 0.46, 1); lijn(ctx, o, i % 4 === 1 ? T.l : T.b, w * 0.24, 1);
        } else {
          lijn(ctx, lijnPad([[-lang * 0.5, 0], [lang * 0.5, 0]]), T.d, w * 0.62, 1);
          lijn(ctx, lijnPad([[-lang * 0.42, -w * 0.08], [lang * 0.42, -w * 0.08]]), T.b, w * 0.32, 1);
        }
        ctx.restore();
      });
    } else lijn(ctx, K.verschoven(pad, -ww * 0.12, -ww * 0.2), T.l, ww * 0.35, 0.85);
  }
  // De hangers (van voren; opzij gedraaid zie je ze op de kant)
  const HANGER = {
    plaatje(ctx, m, x, y, T, z) {                                          // klein rond plaatje (de oma), met een ringetje
      const r = 3.4 * z;
      lijn(ctx, ellips(x, y - 0.6, 0.9 * z, 1.1 * z), T.d, 0.5 * z, 1);
      const p = ellips(x, y + r + 0.4 * z, r, r);
      metaalVorm(ctx, p, T, { binnen: (g) => { zachtVlak(g, ellips(x, y + r + 0.6 * z, r * 0.62, r * 0.62), T.s, 0.5, 0.6 * z); vlak(g, ellips(x - 0.3 * z, y + r + 0.4 * z, r * 0.42, r * 0.52), mix(T.s, '#3a3026', 0.4), 0.6); } });
      glinster(ctx, m, x - r * 0.45, y + r * 0.6, 0.6 * z, T);
    },
    naam(ctx, m, x, y, T, z) {                                             // naamplaat: een balkje met krullen, zonder leesbare letters
      const b = 9 * z, h = 3 * z;
      const p = glad([[x - b, y + 0.6 * z], [x - b * 0.3, y - 0.3 * z], [x + b * 0.3, y - 0.3 * z], [x + b, y + 0.6 * z], [x + b * 0.9, y + h], [x, y + h + 0.4 * z], [x - b * 0.9, y + h]], false, 1);
      metaalVorm(ctx, p, T, { binnen: (g) => {
        if ((m.fijn || 1) * z > 1.5) for (let i = 0; i < 6; i++) lijn(g, lijnPad([[x - b * 0.8 + i * b * 0.31, y + h * 0.85], [x - b * 0.7 + i * b * 0.31, y + h * 0.2], [x - b * 0.62 + i * b * 0.31, y + h * 0.7]]), T.d, 0.35 * z, 0.8);
      } });
      glinster(ctx, m, x - b * 0.5, y + 0.6 * z, 0.6 * z, T);
    },
    penning(ctx, m, x, y, T, z) {                                          // twee hondenpenningen, iets verschoven
      for (const [dx, dy, r] of [[1.6, 1.4, 0.18], [-1.2, 0, -0.08]]) {
        const cx = x + dx * z, cy = y + dy * z + 4.6 * z;
        const p = new Path2D(); p.roundRect(-2.6 * z, -4 * z, 5.2 * z, 8 * z, 1.6 * z);
        const q = new Path2D(); q.addPath(p, new DOMMatrix().translate(cx, cy).rotate(r * 57.3)); q.bb = [cx - 3 * z, cy - 4.4 * z, cx + 3 * z, cy + 4.4 * z];
        metaalVorm(ctx, q, T, { binnen: (g) => { if ((m.fijn || 1) * z > 1.5) for (let i = 0; i < 3; i++) lijn(g, lijnPad([[cx - 1.4 * z, cy - 1.2 * z + i * 1.3 * z], [cx + 1.4 * z, cy - 1.2 * z + i * 1.3 * z]]), T.s, 0.3 * z, 0.7); } });
      }
      glinster(ctx, m, x - 2.4 * z, y + 2 * z, 0.5 * z, T);
    },
    munt(ctx, m, x, y, T, z) {                                             // grote munt met een rand en een kop in reliëf (geen teken)
      const r = 6.4 * z, cy = y + r + 1.4 * z;
      vlak(ctx, ellips(x, y + 0.2 * z, 1.3 * z, 1.6 * z), T.d);
      const p = ellips(x, cy, r, r);
      zachtVlak(ctx, ellips(x + 1.2 * z, cy + 1.6 * z, r, r), '#000000', 0.4, 1.6 * z);
      metaalVorm(ctx, p, T, { binnen: (g) => {
        lijn(g, ellips(x, cy, r * 0.82, r * 0.82), T.s, 0.6 * z, 0.9);
        lijn(g, ellips(x - 0.2 * z, cy - 0.2 * z, r * 0.8, r * 0.8), T.l, 0.35 * z, 0.6);
        if ((m.fijn || 1) * z > 1.2) {                                     // kop in profiel, als reliëf
          const kop = glad([[x - 1.6 * z, cy - 3.4 * z], [x + 1.4 * z, cy - 3.6 * z], [x + 2.6 * z, cy - 1.2 * z], [x + 2 * z, cy + 1.6 * z], [x + 1 * z, cy + 3.4 * z], [x - 2 * z, cy + 3.4 * z], [x - 1.4 * z, cy + 1.6 * z], [x - 2.8 * z, cy + 0.6 * z], [x - 2.2 * z, cy - 1 * z]], false, 1);
          zachtVlak(g, K.verschoven(kop, 0.5 * z, 0.5 * z), T.d, 0.6, 0.4 * z);
          vlak(g, kop, T.b, 0.85); zachtVlak(g, K.verschoven(kop, -0.4 * z, -0.4 * z), T.l, 0.35, 0.5 * z);
        }
      } });
      glinster(ctx, m, x - r * 0.5, cy - r * 0.5, 0.8 * z, T);
    },
    medaillon(ctx, m, x, y, T, z) {                                        // ovaal medaillon met een scharnier
      const cy = y + 5.6 * z;
      vlak(ctx, ellips(x, y + 0.4 * z, 0.9 * z, 1.2 * z), T.d);
      const p = ellips(x, cy, 3.8 * z, 4.8 * z);
      zachtVlak(ctx, ellips(x + 1 * z, cy + 1.2 * z, 3.8 * z, 4.8 * z), '#000000', 0.35, 1.2 * z);
      metaalVorm(ctx, p, T, { binnen: (g) => {
        lijn(g, ellips(x, cy, 2.9 * z, 3.9 * z), T.s, 0.4 * z, 0.8);
        if ((m.fijn || 1) * z > 1.6) lijn(g, lijnPad([[x - 1.6 * z, cy + 1 * z], [x - 0.4 * z, cy - 1.4 * z], [x + 1 * z, cy + 0.2 * z], [x + 1.8 * z, cy - 1.2 * z]]), T.d, 0.3 * z, 0.6);
      } });
      glinster(ctx, m, x - 1.6 * z, cy - 2 * z, 0.65 * z, T);
    },
    slot(ctx, m, x, y, T, z) {                                             // groot slot vol stenen (hanger van de iced)
      const b = 6.2 * z, top = y + 6 * z, h = 9.5 * z;
      // beugel
      const beugel = lijnPad([[x - 3.6 * z, top + 0.4 * z], [x - 3.6 * z, y + 2.6 * z], [x, y - 0.6 * z], [x + 3.6 * z, y + 2.6 * z], [x + 3.6 * z, top + 0.4 * z]]);
      lijn(ctx, beugel, T.d, 2.2 * z, 1); lijn(ctx, beugel, T.b, 1.3 * z, 1); lijn(ctx, K.verschoven(beugel, -0.3 * z, -0.3 * z), T.l, 0.5 * z, 0.8);
      const p = new Path2D(); p.roundRect(x - b, top, b * 2, h, 1.8 * z); p.bb = [x - b, top, x + b, top + h];
      zachtVlak(ctx, K.verschoven(p, 1.4 * z, 1.8 * z), '#000000', 0.45, 1.8 * z);
      pave(ctx, m, p, p.bb, 0.85 * z, 31);
      omtrek(ctx, p, T.d, 0.8, 0.9);
      vlak(ctx, ellips(x, top + h * 0.5, 1 * z, 1.2 * z), '#1a1d22');
      glinster(ctx, m, x - b * 0.5, top + h * 0.3, 1 * z, T);
      glinster(ctx, m, x + b * 0.4, top + h * 0.75, 0.7 * z, T, 0.7);
    },
  };
  // Kettingen: lengte (laagste punt onder de halsbasis), dikte, soort schakel, hanger
  const KETTING = {
    dunketting: { diep: 26, w: 0.7, soort: 'kabel' },
    plaatje: { diep: 32, w: 0.6, soort: 'kabel', hanger: 'plaatje' },
    naamketting: { diep: 34, w: 0.85, soort: 'kabel', hanger: 'naam' },
    zilver: { diep: 34, w: 1.5, soort: 'schakel' },
    dogtag: { diep: 44, w: 0.9, soort: 'bol', hanger: 'penning' },
    goud: { diep: 36, w: 2.3, soort: 'schakel', zwaar: 0.6 },
    muntketting: { diep: 46, w: 1.6, soort: 'schakel', hanger: 'munt', zwaar: 0.4 },
    medaillon: { diep: 38, w: 0.6, soort: 'kabel', hanger: 'medaillon' },
    cuban: { diep: 28, w: 3.6, soort: 'cubaans', zwaar: 1 },
    iced: { diep: 50, w: 2.8, soort: 'cubaans', hanger: 'slot', zwaar: 0.8, steen: true },
  };
  // Waar de ketting om de hals ligt: de halsbasis van het hoofd (PC1, Man.hoofdOud(c).nek) en de halsrand van wat hij draagt.
  function halsVan(m) {
    const n = oudVan(m).nek || 24;
    const a = A(m);
    const basis = (a.nek ? a.nek[1] : 122) - 4;                  // net boven de halsbasis
    return { n, top: basis, rand: (m.hals && m.hals.y) || null };
  }
  function kettingVoor(ctx, m, stuk, def) {
    if (m.kant === 'achter') return;
    const k = KETTING[def.id], T = metaalVan(stuk, 'zilver'), h = halsVan(m);
    const top = h.top - (k.zwaar || 0) * 2, diep = Math.max(h.top + k.diep, h.rand ? h.rand + 6 : 0);
    const pts = boogVoor({ top, diep, wijd: h.n + 4 + (k.zwaar || 0) * 2, zwaar: k.zwaar || 0 });
    if (k.steen) {
      // iced: de schakels vol stenen
      schakels(ctx, m, pts, METAAL.zilver, 'cubaans', k.w);
      if ((m.fijn || 1) * k.w > 1.4) for (const q of langs(pts, k.w * 0.9)) vlak(ctx, ellips(q[0], q[1], k.w * 0.3, k.w * 0.3), (q[0] * 7 | 0) % 3 ? '#e8f0f8' : '#ffffff', 0.85);
    } else schakels(ctx, m, pts, T, k.soort, k.w);
    // één fel lichtpunt aan de lichte kant van de boog
    const g = pts[Math.round(pts.length * 0.3)];
    glinster(ctx, m, g[0], g[1] - k.w * 0.2, Math.max(0.45, k.w * 0.32), T);
    if (k.hanger) HANGER[k.hanger](ctx, m, 0, diep, k.steen ? METAAL.zilver : T, 1);
  }
  function kettingZij(ctx, m, stuk, def) {
    const k = KETTING[def.id], T = metaalVan(stuk, 'zilver'), h = halsVan(m), a = A(m);
    const top = h.top, diep = Math.max(h.top + k.diep, h.rand ? h.rand + 6 : 0);
    // onder een jas zie je alleen het stuk aan de keel, boven de kraag; zonder jas hangt hij voor de borst
    const jas = m.heeft && (m.heeft('jas') || m.heeft('overjas'));
    const pts = lijnPunten(jas ? [[-2, top - 4], [-10, top], [-17, top + 5], [-21, top + 11]] : boogZij(m, a, { top, diep }));
    schakels(ctx, m, pts, k.steen ? METAAL.zilver : T, k.soort, k.w);
    const g = pts[Math.round(pts.length * 0.55)];
    glinster(ctx, m, g[0], g[1], Math.max(0.45, k.w * 0.32), T);
    if (k.hanger && !jas) {
      // de hanger valt van de borst af en draait half naar ons toe
      const q = pts[pts.length - 1];
      ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(0.55, 1); ctx.translate(-q[0], -q[1]);
      HANGER[k.hanger](ctx, m, q[0] - 1, q[1], k.steen ? METAAL.zilver : T, 1);
      ctx.restore();
    }
  }
  // een vloeiende kromme als punten (voor langs())
  function lijnPunten(pts) {
    const uit = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let t = 0; t < 1; t += 0.125) {
        const t2 = t * t, t3 = t2 * t;
        uit.push([0, 1].map((j) => 0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
      }
    }
    uit.push(pts[pts.length - 1].slice(0, 2));
    return uit;
  }
  // Van opzij valt de romp van een jas over de hals; de ketting ligt er in profiel bovenop. Daarom tekent hij van opzij in de fase
  // van de nabije arm (na de romp), in het assenstelsel van de romp. Van voren tekent hij gewoon op zijn laag (tussen trui en jas).
  function kettingArm(ctx, m, stuk, def, s) {
    if (m.kant !== 'zij' || s < 0) return;
    const a = m.a, R = a.romp;
    ctx.save();
    if (R) { ctx.translate(0, R.dy || 0); if (R.hoek) { ctx.translate(R.om[0], R.om[1]); ctx.rotate(R.hoek); ctx.translate(-R.om[0], -R.om[1]); } }
    const was = m.a; if (a.rust) m.a = a.rust;
    try { kettingZij(ctx, m, stuk, def); } finally { m.a = was; ctx.restore(); }
  }
  function kettingGroot(ctx, m, stuk, def) {
    const k = KETTING[def.id], T = metaalVan(stuk, 'zilver');
    const z = 2.2;                                                       // vergroot: de schakels worden echt schakels
    const pts = boogVoor({ top: -40, diep: k.hanger ? 6 : 22, wijd: 38, zwaar: k.zwaar || 0 });
    const w = k.w * z * 0.9;
    if (k.steen) {
      schakels(ctx, m, pts, METAAL.zilver, 'cubaans', w);
      for (const q of langs(pts, w * 0.9)) steen(ctx, m, q[0], q[1], w * 0.3, 'wit', q[0]);
    } else schakels(ctx, m, pts, T, k.soort, w);
    const g = pts[12]; glinster(ctx, m, g[0], g[1], w * 0.35, T);
    if (k.hanger) HANGER[k.hanger](ctx, m, 0, 6, k.steen ? METAAL.zilver : T, z * 1.1);
  }

  /* ================================================================ dassen en sjaals (plek nek) ==== */
  function dasVoor(ctx, m, stuk, def) {
    if (m.kant === 'achter') return;
    const a = A(m), h = halsVan(m), n = h.n;
    const T = tonen(stofKleur(stuk.c, '#1f283d'), { glans: def.id === 'zijdedas' ? 0.8 : 0.4 });
    const T2 = stuk.c2 ? tonen(stofKleur(stuk.c2, '#521c26')) : null;
    const y0 = h.top - 12, breed = def.id === 'zijdedas' ? 1.18 : def.id === 'streepdas' ? 0.92 : 1;
    const eind = (a.taille ? a.taille[1] : 322) + 6;
    // knoop onder de kraag
    const kn = glad([[-5.4 * breed, y0], [5.4 * breed, y0], [4 * breed, y0 + 10], [0, y0 + 12], [-4 * breed, y0 + 10]], false, 1);
    const blad = glad([[-4 * breed, y0 + 10], [4 * breed, y0 + 10], [10.5 * breed, eind - 12], [0, eind, 1], [-10.5 * breed, eind - 12]], false, 1);
    vorm(ctx, blad, T, { kern: 0.7, rand: 0.6, binnen: (g, t) => {
      if (T2) {                                                          // schuine strepen
        g.save(); g.clip(blad);
        for (let y = y0; y < eind + 20; y += 9) { const s = glad([[-14, y], [14, y - 10], [14, y - 6.5], [-14, y + 3.5]], false, 1); vlak(g, s, T2.b, 0.9); }
        g.restore();
      }
      zachtLijn(g, lijnPad([[-1.2, y0 + 16], [-2, eind - 20]]), t.l, 0.35, 1.6, 1.4);
      zachtLijn(g, lijnPad([[0, y0 + 12], [1, y0 + 30]]), t.d, 0.45, 1.2, 1);       // kuiltje onder de knoop
    } });
    vorm(ctx, kn, T, { kern: 0.66, rand: 0.4, boven: 0.25 });
    zachtVlak(ctx, ellips(0, y0 + 11, 5, 2), '#000000', 0.3, 1.2);
    void n;
  }
  function dasZij(ctx, m, stuk, def) {
    const h = halsVan(m), L = m.L || {}, buik = L.buik || 0;
    const T = tonen(stofKleur(stuk.c, '#1f283d'), { glans: 0.5 });
    const y0 = h.top - 12;
    const voor = (y) => -24 - Math.min(78, (y - 120)) * 0.32 - buik * Math.min(1, Math.max(0, (y - 200) / 100)) * 12 - 1.5;
    const pts = [];
    for (let y = y0 + 4; y <= 326; y += 12) pts.push([voor(y), y]);
    const p = glad(pts.map((q) => [q[0] - 1.4, q[1]]).concat(pts.slice().reverse().map((q) => [q[0] + 1.6, q[1]])), false, 1);
    vorm(ctx, p, T, { kern: 0.6, rand: 0, lijn: 0.8 });
    vorm(ctx, glad([[-20, y0], [-14, y0 - 1], [-13, y0 + 9], [-19, y0 + 11]], false, 1), T, { kern: 0.6, rand: 0 });
    void stuk;
  }
  function vlinderVoor(ctx, m, stuk) {
    if (m.kant === 'achter') return;
    const h = halsVan(m), y = h.top - 10;
    const T = tonen(stofKleur(stuk.c, '#1d1d20'), { glans: 0.7 });
    for (const s of [-1, 1]) {
      const v = glad([[s * 2, y - 2.6], [s * 11, y - 5.4], [s * 13, y], [s * 11, y + 5.4], [s * 2, y + 2.6]], false, 1);
      vorm(ctx, v, T, { kern: s > 0 ? 0.55 : 0.85, rand: 0.4, binnen: (g, t) => zachtLijn(g, lijnPad([[s * 4, y], [s * 10, y - 1.5]]), t.d, 0.4, 0.8, 0.6) });
    }
    vorm(ctx, ellips(0, y, 2.6, 3), T, { kern: 0.6, rand: 0, boven: 0.3 });
  }
  function vlinderZij(ctx, m, stuk) {
    const h = halsVan(m), y = h.top - 10;
    const T = tonen(stofKleur(stuk.c, '#1d1d20'), { glans: 0.7 });
    vorm(ctx, glad([[-22, y - 5], [-17, y - 2], [-17, y + 2], [-22, y + 5], [-24, y]], false, 1), T, { kern: 0.6, rand: 0 });
  }
  // Sjaals: bandana (driehoek onder de kin), gebreid (dikke rol), kasjmier (los om de nek, twee banen over de borst)
  function sjaalVoor(ctx, m, stuk, def) {
    const h = halsVan(m), n = h.n, y = h.top;
    const T = tonen(stofKleur(stuk.c, '#383b40'));
    if (m.kant === 'achter') {                                         // van achteren: de rol om de nek
      const dik = def.id === 'gebreid' ? 14 : def.id === 'bandana' ? 6 : 9;
      vorm(ctx, glad([[-n - 8, y - 18], [n + 8, y - 18], [n + 10, y - 18 + dik], [0, y - 16 + dik], [-n - 10, y - 18 + dik]], false, 1), T, { kern: 0.72, rand: 1 });
      return;
    }
    if (def.id === 'bandana') {
      const rol = glad([[-n - 5, y - 14], [0, y - 9], [n + 5, y - 14], [n + 7, y - 6], [0, y - 1], [-n - 7, y - 6]], false, 1);
      const punt = glad([[-n + 2, y - 7], [n - 2, y - 7], [3, y + 20, 1], [-3, y + 20, 1]], false, 1);
      vorm(ctx, punt, T, { kern: 0.72, rand: 0.8, binnen: (g, t) => {
        // het paisleyloze bandanapatroon: een rand van stippen
        if ((m.fijn || 1) > 1.2) for (let i = 0; i < 9; i++) { const t2 = i / 8; vlak(g, ellips(-n + 5 + (n - 5) * t2, y - 4 + t2 * 21, 0.8, 0.8), mix(t.b, '#d8d2c4', 0.5), 0.5); vlak(g, ellips(n - 5 - (n - 5) * t2, y - 4 + t2 * 21, 0.8, 0.8), mix(t.b, '#d8d2c4', 0.5), 0.5); }
        zachtLijn(g, lijnPad([[-6, y], [0, y + 12], [5, y + 2]]), t.d, 0.4, 1.4, 1.4);
      } });
      vorm(ctx, rol, T, { kern: 0.7, rand: 0.6, boven: 0.2, binnen: (g, t) => zachtLijn(g, lijnPad([[-n, y - 9], [0, y - 5], [n, y - 9]]), t.d, 0.45, 1.4, 1.2) });
      return;
    }
    if (def.id === 'gebreid') {
      const rol = glad([[-n - 13, y - 16], [-n + 2, y - 20], [n - 2, y - 20], [n + 13, y - 16], [n + 16, y - 2], [n + 4, y + 10], [-n - 4, y + 10], [-n - 16, y - 2]], false, 1);
      vorm(ctx, rol, T, { kern: 0.74, rand: 1.6, binnen: (g, t) => {
        for (let i = -6; i <= 6; i++) zachtLijn(g, lijnPad([[i * 6, y - 20], [i * 6.4, y - 4], [i * 6, y + 10]]), t.d, 0.3, 1.2, 0.8);
        zachtLijn(g, lijnPad([[-n - 12, y - 4], [0, y + 2], [n + 12, y - 4]]), t.d, 0.55, 2.2, 1.8);
      } });
      const eind = glad([[-n + 2, y + 4], [-n + 14, y + 4], [-n + 14, y + 48], [-n + 2, y + 46]], false, 1);
      vorm(ctx, eind, T, { kern: 0.7, rand: 0.8, binnen: (g, t) => { for (let x = -n + 4; x < -n + 14; x += 2.6) zachtLijn(g, lijnPad([[x, y + 6], [x, y + 45]]), t.d, 0.3, 0.8, 0.6); } });
      return;
    }
    // kasjmier: om de nek gelegd, beide uiteinden naar voren over de borst (de zoom met franjes)
    const eindY = y + 150;
    vorm(ctx, glad([[-n - 8, y - 18], [n + 8, y - 18], [n + 12, y - 4], [0, y + 4], [-n - 12, y - 4]], false, 1), T, { kern: 0.72, rand: 1 });
    for (const s of [-1, 1]) {
      const baan = glad([[s * (n - 1), y - 8], [s * (n + 13), y - 6], [s * (n + 15), y + 40], [s * (n + 13), eindY], [s * (n - 1), eindY + 2], [s * (n - 3), y + 40]], false, 1);
      vorm(ctx, baan, T, { kern: s > 0 ? 0.55 : 0.85, rand: 1.2, binnen: (g, t) => {
        zachtLijn(g, lijnPad([[s * (n + 4), y], [s * (n + 6), y + 60], [s * (n + 5), eindY - 4]]), t.d, 0.3, 2, 2);
        if ((m.fijn || 1) > 1.2) for (let x = n; x < n + 13; x += 1.6) lijn(g, lijnPad([[s * x, eindY - 1], [s * x, eindY + 2]]), t.d, 0.35, 0.6);
      } });
    }
  }
  function sjaalZij(ctx, m, stuk, def) {
    const h = halsVan(m), y = h.top;
    const T = tonen(stofKleur(stuk.c, '#383b40'));
    if (def.id === 'bandana') {
      vorm(ctx, glad([[-20, y - 16], [24, y - 18], [26, y - 8], [-18, y - 2], [-30, y + 16], [-26, y - 6]], false, 1), T, { kern: 0.66, rand: 0.6 });
      return;
    }
    const dik = def.id === 'gebreid' ? 10 : 6;
    vorm(ctx, glad([[-24, y - 20], [28, y - 22], [34, y - 8], [26, y + 4], [-22, y + dik], [-30, y - 6]], false, 1), T, { kern: 0.68, rand: 1.2, binnen: (g, t) => {
      if (def.id === 'gebreid') for (let x = -22; x < 30; x += 5) zachtLijn(g, lijnPad([[x, y - 20], [x + 1, y + 4]]), t.d, 0.3, 1, 0.8);
    } });
    if (def.id === 'sjaal') vorm(ctx, glad([[-24, y], [-14, y], [-28, y + 150], [-38, y + 148]], false, 1), T, { kern: 0.7, rand: 1 });
  }

  /* ================================================================ oor ==== */
  // de oorlel van voren (s = ±1) en van opzij; bij zestig hangt hij lager (Man.hoofdOud(c).hang)
  function lelVoor(m, s) { const g = (oudVan(m).hang || 0) * 1.5; return [36.4 * s, 68.8 + g]; }
  function lelZij(m) { const g = (oudVan(m).hang || 0) * 1.4; return [9, 67.8 + g]; }
  const OOR = {
    oorring: { soort: 'ring', r: 2.2, beide: true },
    knopje: { soort: 'knop', r: 1.25 },
    goudknop: { soort: 'knop', r: 1.35 },
    knopjes: { soort: 'steen', r: 1.25, beide: true },
    zwareknop: { soort: 'vierkant', r: 1.9, beide: true },
  };
  function oorStuk(ctx, m, stuk, def, x, y, s) {
    const o = OOR[def.id], T = def.id === 'knopjes' ? METAAL.zilver : metaalVan(stuk, 'zilver');
    if (o.soort === 'ring') {
      // ringetje door de lel: de boog onder en naast de lel; het stuk door de lel valt weg achter de huid
      const r = o.r, cx = x + 0.4 * s, cy = y + r * 0.9;
      const p = new Path2D(); p.arc(cx, cy, r, -Math.PI * 0.42, Math.PI * 1.42); p.bb = [cx - r, cy - r, cx + r, cy + r];
      lijn(ctx, K.verschoven(p, 0.3, 0.5), '#000000', minW(m, 0.9, 0.9), 0.3);
      lijn(ctx, p, T.d, minW(m, 0.95, 1), 1);
      lijn(ctx, p, T.b, minW(m, 0.55, 0.6), 1);
      glinster(ctx, m, cx - r * 0.7, cy + r * 0.3, 0.4, T);
      return;
    }
    if (o.soort === 'steen') {
      if (stuk.variant === 'zwart') steen(ctx, m, x, y, o.r, 'zwart', s);
      else { steen(ctx, m, x, y, o.r, 'wit', s); glinster(ctx, m, x - 0.3, y - 0.3, 0.5, METAAL.zilver); }
      return;
    }
    if (o.soort === 'vierkant') {
      const r = o.r, p = new Path2D(); p.rect(x - r, y - r, r * 2, r * 2); p.bb = [x - r, y - r, x + r, y + r];
      metaalVorm(ctx, p, T, { lijn: 0.6 });
      const q = new Path2D(); q.rect(x - r * 0.72, y - r * 0.72, r * 1.44, r * 1.44); q.bb = [x - r * 0.72, y - r * 0.72, x + r * 0.72, y + r * 0.72];
      pave(ctx, m, q, q.bb, r * 0.36, 5 + s);
      glinster(ctx, m, x - r * 0.4, y - r * 0.4, 0.55, METAAL.zilver);
      return;
    }
    const p = ellips(x, y, o.r, o.r);
    metaalVorm(ctx, p, T, { lijn: 0.5 });
    glinster(ctx, m, x - o.r * 0.35, y - o.r * 0.35, 0.4, T);
  }
  function oorVoor(ctx, m, stuk, def) {
    const o = OOR[def.id];
    for (const s of o.beide ? [-1, 1] : [1]) { const [x, y] = lelVoor(m, s); oorStuk(ctx, m, stuk, def, x, y, s); }
  }
  function oorZij(ctx, m, stuk, def) { const [x, y] = lelZij(m); oorStuk(ctx, m, stuk, def, x, y, -1); }
  function oorGroot(ctx, m, stuk, def) {
    const o = OOR[def.id], z = 9;
    // twee stuks naast elkaar, zoals in een doosje
    const d = Object.assign({}, def);
    ctx.save(); ctx.scale(z, z);
    const mm = Object.assign({}, m, { fijn: (m.fijn || 1) * z });
    for (const s of o.beide ? [-1, 1] : [0]) oorStuk(ctx, mm, stuk, d, s * 3.4, o.soort === 'ring' ? -2 : 0, s || 1);
    ctx.restore();
  }

  /* ================================================================ grills (mond) ==== */
  // Een grill zie je alleen als de lippen iets uit elkaar staan. De mond blijft hard: geen lach, de hoeken strak,
  // de onderlip zakt een fractie en de bovenlip trekt aan zijn rechterkant (links op het scherm) iets op.
  const GRILL = {
    zilvergrill: { boven: false, onder: true },
    grill: { boven: true, onder: true },
    steengrill: { boven: true, onder: true, stenen: 'rij' },
    diagrill: { boven: true, onder: true, stenen: 'vol' },
  };
  function tanden(ctx, m, T, g, x0, x1, yb, ym, yo, d) {
    // yb bovenkant (onder de bovenlip), ym de bijtlijn, yo onderkant (boven de onderlip); d.boven/d.onder met metaal of tand
    const n = 8, tb = (x1 - x0) / n, f = m.fijn || 1;
    const TAND = { l: '#efe7d6', b: '#d4c8b0', s: '#9a8d74', d: '#5a5040', g: '#ffffff' };
    for (const rij of ['boven', 'onder']) {
      const met = g[rij], Tm = met ? T : TAND;
      const y0 = rij === 'boven' ? yb : ym, y1 = rij === 'boven' ? ym : yo;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * tb, mid = Math.abs(i + 0.5 - n / 2) / (n / 2);
        const yy0 = y0 + (rij === 'boven' ? mid * 0.5 : 0), yy1 = y1 - (rij === 'onder' ? mid * 0.4 : 0);
        const p = new Path2D(); p.roundRect(x + 0.08, yy0, tb - 0.16, yy1 - yy0, Math.min(0.5, tb * 0.25)); p.bb = [x, yy0, x + tb, yy1];
        if (met) {
          metaalVorm(ctx, p, Tm, { lijn: 0, hoek: 1.3 });
          if (g.stenen === 'vol' || (g.stenen === 'rij' && rij === 'boven')) {
            if (f > 2.5) steen(ctx, m, x + tb / 2, (yy0 + yy1) / 2, Math.min(tb, yy1 - yy0) * 0.34, 'wit', i);
            else vlak(ctx, ellips(x + tb / 2, (yy0 + yy1) / 2, 0.35, 0.35), '#ffffff', 0.9);
          }
        } else vlak(ctx, p, mix(Tm.b, '#3a2a22', 0.15 + mid * 0.35));
        if (f > 2.2) lijn(ctx, lijnPad([[x + 0.05, yy0], [x + 0.05, yy1]]), '#1a0e0a', 0.18, 0.6);
      }
    }
  }
  function grillVoor(ctx, m, stuk, def) {
    if (m.kant === 'achter') return;
    const g = GRILL[def.id], T = def.id === 'diagrill' ? METAAL.zilver : metaalVan(stuk, 'goud');
    const H = Man.huidTonen ? Man.huidTonen(m) : m.huid;
    const O = oudVan(m), y = 81, w = 12.4 + (O.plooi || 0) * 0.4;
    if (typeof Man.mondOpen === 'function') {                      // de haak van PC1, als hij er is
      Man.mondOpen(ctx, m, (g2, open, maat) => tanden(g2, m, T, g, maat.x0, maat.x1, maat.yb, maat.ym, maat.yo, g));
      return;
    }
    const kop = Man.kopPad ? Man.kopPad(m) : null;
    ctx.save(); if (kop) ctx.clip(kop);
    // de onderlip zakt: eerst de oude onderlip met huid toedekken, dan de nieuwe iets lager
    const hoekL = [-w, y + 0.2], hoekR = [w, y + 0.5];
    // bovenlip vrijwel recht (geen lach), aan zijn rechterkant (links op het scherm) een fractie opgetrokken
    const opening = glad([hoekL.concat(1), [-9.5, y - 0.9], [-4, y - 1], [3, y - 0.5], [9, y - 0.2], hoekR.concat(1), [9, y + 1.9], [3, y + 2.4], [-4, y + 2.4], [-9.5, y + 1.8]], false, 1);
    const onderlip = glad([[-w + 1.2, y + 1.2, 1], [-7, y + 2.6], [0, y + 3.1], [7, y + 2.8], [w - 1.2, y + 1.4, 1], [6, y + 5.2 - (O.hang || 0) * 0.4], [0, y + 5.6 - (O.hang || 0) * 0.4], [-6, y + 5.1]], false, 1);
    zachtVlak(ctx, ellips(0, y + 3.4, w - 1, 2.6), H.b, 0.55, 1.2);
    vlak(ctx, opening, '#1b0d0b');
    ctx.save(); ctx.clip(opening);
    tanden(ctx, m, T, g, -9.8, 9.8, y - 1.3, y + 0.85, y + 2.7, g);
    // schaduw van de bovenlip op de tanden en het donker in de mondhoeken
    zachtVlak(ctx, glad([[-w, y - 3], [w, y - 3], [w, y - 0.4], [0, y - 0.2], [-w, y - 0.6]], false, 1), '#120806', 0.55, 0.6);
    for (const s of [-1, 1]) zachtVlak(ctx, ellips(s * (w - 2), y + 0.8, 3, 2.4), '#0c0504', 0.85, 0.8);
    ctx.restore();
    // nieuwe onderlip en de randen
    vlak(ctx, onderlip, mix(H.lip || H.b, H.b, 0.3), 0.92);
    zachtVlak(ctx, ellips(-2.4, y + 4, 3.4, 0.8), H.l, 0.32, 0.8);
    zachtVlak(ctx, ellips(0, y + 6.4, 7, 1.2), H.d, 0.35, 0.9);
    lijn(ctx, lijnPad([[-w, y + 0.2], [-9.5, y - 0.9], [-4, y - 1], [3, y - 0.5], [9, y - 0.2], [w, y + 0.5]]), mix(H.d, '#140806', 0.4), 0.55, 0.9);
    lijn(ctx, lijnPad([[-9.5, y + 1.8], [-4, y + 2.4], [3, y + 2.4], [9, y + 1.9]]), mix(H.d, '#140806', 0.3), 0.4, 0.7);
    ctx.restore();
    // het lichtpunt: altijd zichtbaar, ook op 48 px
    glinster(ctx, m, -3.6, y - 0.2, 0.55, T);
  }
  function grillZij(ctx, m, stuk, def) {
    const g = GRILL[def.id], T = def.id === 'diagrill' ? METAAL.zilver : metaalVan(stuk, 'goud');
    const H = Man.huidTonen ? Man.huidTonen(m) : m.huid;
    const y = 81.4;
    const open = glad([[-36.4, y - 0.6, 1], [-31, y - 0.2], [-28.6, y + 0.6, 1], [-31, y + 1.6], [-35.6, y + 2]], false, 1);
    vlak(ctx, open, '#1b0d0b');
    ctx.save(); ctx.clip(open);
    const p = glad([[-36.2, y - 1], [-33, y - 1], [-33, y + 2.4], [-36.2, y + 2.4]], false, 1);
    if (g.boven) metaalVorm(ctx, glad([[-36.2, y - 1], [-32.6, y - 1], [-32.6, y + 0.7], [-36.2, y + 0.7]], false, 1), T, { lijn: 0 });
    else vlak(ctx, glad([[-36.2, y - 1], [-32.6, y - 1], [-32.6, y + 0.7], [-36.2, y + 0.7]], false, 1), '#d8cdb6');
    metaalVorm(ctx, glad([[-36, y + 0.7], [-32.4, y + 0.7], [-32.4, y + 2.4], [-36, y + 2.4]], false, 1), T, { lijn: 0 });
    void p;
    ctx.restore();
    lijn(ctx, lijnPad([[-36.6, y + 2.2], [-32, y + 2], [-29, y + 1]]), mix(H.d, '#140806', 0.3), 0.45, 0.8);
    glinster(ctx, m, -35.2, y + 0.4, 0.5, T);
  }
  function grillGroot(ctx, m, stuk, def) {
    // de grill los: een boog van kapjes, boven en onder, van voren
    const g = GRILL[def.id], T = def.id === 'diagrill' ? METAAL.zilver : metaalVan(stuk, 'goud');
    for (const rij of ['boven', 'onder']) {
      if (!g[rij]) continue;
      const y0 = rij === 'boven' ? -18 : 4, n = 6;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n - 0.5, x = t * 76, bocht = t * t * 40;
        const b = 11.4 - Math.abs(t) * 4, h = (rij === 'boven' ? 15 : 12) - Math.abs(t) * 3;
        const yy = rij === 'boven' ? y0 + bocht * 0.6 : y0 - bocht * 0.4;
        const p = new Path2D(); p.roundRect(x - b / 2, yy, b, h, rij === 'boven' ? [1, 1, 4, 4] : [4, 4, 1, 1]); p.bb = [x - b / 2, yy, x + b / 2, yy + h];
        zachtVlak(ctx, K.verschoven(p, 1.4, 2), '#000000', 0.45, 2);
        metaalVorm(ctx, p, T, { hoek: 1.2, lijn: 0.8 });
        if (g.stenen === 'vol') { for (const [dx, dy] of [[-0.24, 0.3], [0.24, 0.3], [0, 0.62], [-0.24, 0.86], [0.24, 0.86]]) steen(ctx, m, x + dx * b, yy + dy * h * (rij === 'boven' ? 1 : 0.85), b * 0.17, 'wit', i + dx); }
        else if (g.stenen === 'rij' && rij === 'boven') steen(ctx, m, x, yy + h * 0.55, b * 0.24, 'wit', i);
        if (i === 1) glinster(ctx, m, x - b * 0.25, yy + h * 0.25, 1.2, T);
      }
    }
  }

  /* ================================================================ horloges en armbanden (pols) ==== */
  // De pols van voren: de arm hangt met de duim naar voren, dus de wijzerplaat zit aan de buitenkant en draait een kwart naar ons toe.
  // Horloge om zijn linkerpols (rechts op het scherm), armband om zijn rechterpols. Van opzij: de nabije pols (rug van de hand naar ons).
  const HORLOGE = {
    digitaal: { kast: 'rechthoek', r: 6.2, band: 'rubber', plaat: '#6e7568', metaal: 'zwart' },
    smart: { kast: 'rechthoek', r: 6.6, band: 'rubber', plaat: '#0b0c0e', metaal: 'zwart', scherm: true },
    duik: { kast: 'rond', r: 7.4, band: 'schakel', plaat: '#121519', rand: 'draai', metaal: 'staal' },
    veldhorloge: { kast: 'rond', r: 6.8, band: 'stof', plaat: '#16171a', metaal: 'staal', mat: true },
    chrono: { kast: 'rond', r: 7.8, band: 'schakel', plaat: '#d8d6d0', tellers: true, metaal: 'staal' },
    steenhorloge: { kast: 'rond', r: 7.2, band: 'schakel', plaat: '#e8e2d2', rand: 'stenen', metaal: 'goud' },
    regent: { kast: 'rond', r: 5.6, band: 'leer', plaat: '#efe6d0', dun: true, metaal: 'goud' },
    goudsteen: { kast: 'rond', r: 7.6, band: 'schakel', plaat: '#d9c58a', rand: 'stenen', metaal: 'goud' },
    icedw: { kast: 'rond', r: 7.8, band: 'pave', plaat: 'pave', rand: 'stenen', metaal: 'goud' },
    openwerk: { kast: 'rond', r: 7.2, band: 'schakel', plaat: 'open', metaal: 'platina' },
  };
  const BAND = {
    kralen: { soort: 'kralen' }, armband: { soort: 'leer' }, schakelarm: { soort: 'schakel' }, zilverarm: { soort: 'glad' }, bangle: { soort: 'bangle' },
  };
  function horlogeT(stuk, h) {
    if (h.metaal === 'zwart') return METAAL.zwart;
    if (h.metaal === 'platina') return METAAL.platina;
    return metaalVan(stuk, h.metaal);
  }
  // De wijzerplaat (ook voor de grote weergave): cx, cy, rx, ry (rx < ry: half gedraaid)
  function wijzerplaat(ctx, m, h, T, stuk, cx, cy, rx, ry) {
    const f = (m.fijn || 1) * Math.min(rx, ry);
    const plaat = ellips(cx, cy, rx, ry);
    if (h.plaat === 'pave') pave(ctx, m, plaat, [cx - rx, cy - ry, cx + rx, cy + ry], Math.max(0.35, ry * 0.12), 17);
    else if (h.plaat === 'open') {
      vlak(ctx, plaat, '#22201c');
      if (f > 3) {
        ctx.save(); ctx.clip(plaat);
        for (const [dx, dy, r] of [[-0.3, -0.25, 0.42], [0.35, 0.2, 0.36], [-0.1, 0.45, 0.22]]) {
          const g = ellips(cx + dx * rx * 2, cy + dy * ry * 2, r * rx * 2, r * ry * 2);
          lijn(ctx, g, T.b, Math.max(0.15, ry * 0.06), 0.9);
          for (let i = 0; i < 8; i++) { const a = i * 0.785; lijn(ctx, lijnPad([[cx + dx * rx * 2, cy + dy * ry * 2], [cx + dx * rx * 2 + Math.cos(a) * r * rx * 2, cy + dy * ry * 2 + Math.sin(a) * r * ry * 2]]), T.s, Math.max(0.1, ry * 0.03), 0.8); }
        }
        vlak(ctx, ellips(cx + 0.35 * rx * 2, cy + 0.2 * ry * 2, rx * 0.12, ry * 0.12), '#7a1e22');
        ctx.restore();
      } else zachtVlak(ctx, ellips(cx - rx * 0.2, cy - ry * 0.2, rx * 0.5, ry * 0.5), T.b, 0.6, Math.max(0.3, ry * 0.2));
    } else if (h.scherm) {
      const p = new Path2D(); p.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, Math.min(rx, ry) * 0.35); p.bb = [cx - rx, cy - ry, cx + rx, cy + ry];
      vlak(ctx, p, '#08090b');
      zachtVlak(ctx, glad([[cx - rx, cy - ry], [cx + rx * 0.2, cy - ry], [cx - rx, cy + ry * 0.4]], false, 1), '#9fb2c8', 0.22, 0.3);
      if (f > 2) { vlak(ctx, glad([[cx - rx * 0.5, cy - ry * 0.12], [cx + rx * 0.5, cy - ry * 0.12], [cx + rx * 0.5, cy + ry * 0.12], [cx - rx * 0.5, cy + ry * 0.12]], false, 1), '#5c7590', 0.5); }
      return;
    } else {
      const plaatKleur = stuk && /marine/.test(stuk.variant || '') ? '#1d2c4a' : h.plaat;
      if (h.kast === 'rechthoek') {
        const p = new Path2D(); p.rect(cx - rx, cy - ry * 0.62, rx * 2, ry * 1.24); vlak(ctx, p, plaatKleur);
        if (f > 2) for (const [dx, b] of [[-0.55, 0.3], [-0.12, 0.3], [0.36, 0.3]]) vlak(ctx, glad([[cx + dx * rx, cy - ry * 0.3], [cx + (dx + b) * rx, cy - ry * 0.3], [cx + (dx + b) * rx, cy + ry * 0.3], [cx + dx * rx, cy + ry * 0.3]], false, 1), '#1d211c', 0.75);
      } else {
        const g = ctx.createRadialGradient(cx - rx * 0.4, cy - ry * 0.4, 0, cx, cy, Math.max(rx, ry));
        g.addColorStop(0, licht(plaatKleur, 0.12)); g.addColorStop(1, donker(plaatKleur, 0.18));
        ctx.save(); ctx.fillStyle = g; ctx.fill(plaat); ctx.restore();
        if (f > 2.4) {
          // indexen, tellers, wijzers (geen cijfers of namen)
          for (let i = 0; i < 12; i++) {
            const a = i * Math.PI / 6, l0 = i % 3 ? 0.78 : 0.68;
            lijn(ctx, lijnPad([[cx + Math.cos(a) * rx * l0, cy + Math.sin(a) * ry * l0], [cx + Math.cos(a) * rx * 0.9, cy + Math.sin(a) * ry * 0.9]]),
              h.plaat === '#121519' || h.plaat === '#16171a' || /marine/.test((stuk && stuk.variant) || '') ? '#dfe6ea' : T.s, Math.max(0.12, ry * (i % 3 ? 0.035 : 0.07)), 0.9);
          }
          if (h.tellers) for (const [dx, dy] of [[-0.42, 0.05], [0.42, 0.05], [0, 0.42]]) lijn(ctx, ellips(cx + dx * rx, cy + dy * ry, rx * 0.2, ry * 0.2), donker(plaatKleur, 0.4), Math.max(0.1, ry * 0.03), 0.9);
          const wz = h.plaat === '#121519' || h.plaat === '#16171a' ? '#e8ecee' : '#1a1a1a';
          lijn(ctx, lijnPad([[cx, cy], [cx - rx * 0.32, cy - ry * 0.42]]), wz, Math.max(0.15, ry * 0.07), 1);
          lijn(ctx, lijnPad([[cx, cy], [cx + rx * 0.55, cy - ry * 0.5]]), wz, Math.max(0.12, ry * 0.05), 1);
          vlak(ctx, ellips(cx, cy, rx * 0.06, ry * 0.06), wz);
        }
      }
    }
    // glas: een schuine glans
    ctx.save(); ctx.clip(plaat);
    zachtVlak(ctx, glad([[cx - rx * 1.2, cy - ry * 0.2], [cx - rx * 0.2, cy - ry * 1.2], [cx + rx * 0.1, cy - ry * 1.1], [cx - rx * 1.1, cy + ry * 0.2]], false, 1), '#ffffff', 0.22, Math.max(0.2, ry * 0.08));
    ctx.restore();
  }
  // Rand om de plaat (kast): glad, met een draaibare rand, of met stenen
  function kastRand(ctx, m, h, T, cx, cy, rx, ry, dik) {
    const buiten = ellips(cx, cy, rx + dik, ry + dik);
    if (h.kast === 'rechthoek') {
      const p = new Path2D(); p.roundRect(cx - rx - dik, cy - ry - dik * 0.4, (rx + dik) * 2, (ry + dik * 0.4) * 2, Math.min(rx, ry) * 0.4); p.bb = [cx - rx - dik, cy - ry - dik, cx + rx + dik, cy + ry + dik];
      metaalVorm(ctx, p, T, { lijn: 0.6 });
      return;
    }
    metaalVorm(ctx, buiten, T, { lijn: 0.6 });
    if (h.rand === 'draai') {
      const ring = ellips(cx, cy, rx + dik * 0.55, ry + dik * 0.55);
      lijn(ctx, ring, /marine/.test(h._variant || '') ? '#1d2c4a' : '#15171a', dik * 0.9, 1);
      if ((m.fijn || 1) * dik > 1.2) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; vlak(ctx, ellips(cx + Math.cos(a) * (rx + dik * 0.55), cy + Math.sin(a) * (ry + dik * 0.55), dik * 0.16, dik * 0.16), '#d6dbe0', 0.9); }
    }
    if (h.rand === 'stenen') {
      const n = Math.max(10, Math.round((rx + ry) * 2.2));
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; steen(ctx, m, cx + Math.cos(a) * (rx + dik * 0.5), cy + Math.sin(a) * (ry + dik * 0.5), dik * 0.42, 'wit', i); }
    }
  }
  // Het bandje dat om de pols loopt (van voren: dwars over de pols, een band met een lichte bovenrand)
  function bandVlak(ctx, m, h, T, stuk, p, bb, richting, steenR) {
    if (h.band === 'pave') { pave(ctx, m, p, bb, steenR || 0.7, 41); omtrek(ctx, p, T.d, 0.6, 0.8); return; }
    if (h.band === 'schakel') {
      metaalVorm(ctx, p, T, { hoek: richting || 0.3, binnen: (g) => {
        if ((m.fijn || 1) > 1.5) {
          const stap = 2.2;
          for (let x = bb[0]; x < bb[2]; x += stap) lijn(g, lijnPad([[x, bb[1]], [x, bb[3]]]), T.d, 0.25, 0.55);
          lijn(g, lijnPad([[bb[0], (bb[1] + bb[3]) / 2], [bb[2], (bb[1] + bb[3]) / 2]]), T.l, 0.3, 0.4);
        }
      } });
      return;
    }
    const kleur = h.band === 'leer' ? (/rose|goud/.test(stuk.variant || '') ? (/rose/.test(stuk.variant) ? '#2a1a14' : '#3c2516') : '#1c1715')
      : h.band === 'stof' ? (/olijf/.test(stuk.variant || '') ? '#4a4c2e' : '#1e1f22') : '#1a1b1e';
    vorm(ctx, p, tonen(kleur, { glans: h.band === 'leer' ? 0.6 : 0 }), { kern: 0.7, rand: 0, lijn: 0.6, binnen: (g, t) => {
      if (h.band === 'stof' && (m.fijn || 1) > 1.6) for (let y = bb[1] + 0.6; y < bb[3]; y += 0.9) lijn(g, lijnPad([[bb[0], y], [bb[2], y]]), t.d, 0.2, 0.4);
      if (h.band === 'leer' && (m.fijn || 1) > 1.8) { lijn(g, lijnPad([[bb[0], bb[1] + 0.6], [bb[2], bb[1] + 0.6]]), t.l, 0.2, 0.5); lijn(g, lijnPad([[bb[0], bb[3] - 0.6], [bb[2], bb[3] - 0.6]]), t.l, 0.2, 0.5); }
    } });
  }
  // De hand van PC5 (man-lijf.js) heeft een eigen assenstelsel: oorsprong de pols, y langs de onderarm naar de vingers, x dwars
  // (negatief = de duimkant). Van voren en van opzij zie je de rug van de hand. Horloge, armband en ring tekenen in dat stelsel,
  // zodat ze in elke houding meedraaien.
  function handAssen(ctx, m, s) {
    const a = m.a, k = s > 0 ? 'l' : 'r', W = a.pols[k], E = a.elleboog[k];
    const d = Math.hypot(W[0] - E[0], W[1] - E[1]) || 1, u = [(W[0] - E[0]) / d, (W[1] - E[1]) / d];
    const sx = m.kant === 'zij' ? 1 : s;
    ctx.transform(u[1] * sx, -u[0] * sx, u[0], u[1], W[0], W[1]);
  }
  const handVormVan = (m, s) => (m.handVorm && m.handVorm[s > 0 ? 'l' : 'r']) || (m.a && m.a.handVorm && m.a.handVorm[s > 0 ? 'l' : 'r']) || 'los';
  // Op welke hand: van voren het horloge links op zijn lijf (rechts op het scherm), ring en armband rechts (in het licht);
  // van opzij alles aan de nabije hand. Van achteren geen ringen.
  function welkeHand(m, s, soort) {
    if (m.kant === 'zij') return s > 0;
    if (m.kant === 'achter') return soort !== 'ring' && s > 0;
    return soort === 'horloge' ? s > 0 : s < 0;
  }
  // Waar de mouw ophoudt (m.mouwTot: hoe ver de bovenste mouw voorbij de pols valt; PC5)
  const mouwTot = (m, s) => (m.mouwTot ? m.mouwTot[s > 0 ? 'l' : 'r'] || 0 : 3);
  // Teken fn in het stelsel van de hand, alleen onder de zoom van de mouw (wat erboven zit, zit onder de mouw)
  function opPols(ctx, m, s, fn) {
    const tot = mouwTot(m, s);
    ctx.save();
    handAssen(ctx, m, s);
    ctx.beginPath(); ctx.rect(-40, tot - 0.4, 80, 80); ctx.clip();
    fn(tot);
    // de zoom werpt een zachte schaduw op wat eronder uitkomt
    if (tot > 0) zachtVlak(ctx, glad([[-13, tot - 3], [13, tot - 3], [13, tot + 0.6], [-13, tot + 0.6]], false, 1), '#000000', 0.35, 1.4);
    ctx.restore();
  }
  function horlogeArm(ctx, m, stuk, def, s) {
    if (!welkeHand(m, s, 'horloge') || handVormVan(m, s) === 'zak') return;
    const h = HORLOGE[def.id], T = horlogeT(stuk, h);
    h._variant = stuk.variant;
    const R = h.r * 0.95, rx = h.kast === 'rechthoek' ? R * 0.78 : R * 0.86, ry = h.kast === 'rechthoek' ? R * 0.92 : R * 0.82;
    const hb = h.dun ? 4.4 : 6;
    opPols(ctx, m, s, (tot) => {
      const y = Math.max(-1, tot + ry * 0.55), cx = 0.6;
      if (m.kant === 'achter') {                                      // alleen het bandje om de pols
        const band = new Path2D(); band.rect(-10, y - hb / 2, 20, hb); band.bb = [-10, y - hb / 2, 10, y + hb / 2];
        bandVlak(ctx, m, h, T, stuk, band, band.bb, 0.3);
        return;
      }
      // band dwars over de pols, de randen buigen weg (de pols is rond)
      const band = glad([[-10.6, y - hb / 2 + 0.8], [0, y - hb / 2], [10.6, y - hb / 2 + 0.8], [10.6, y + hb / 2 + 0.8], [0, y + hb / 2], [-10.6, y + hb / 2 + 0.8]], false, 1);
      zachtVlak(ctx, K.verschoven(band, 0.4, 1.2), '#000000', 0.35, 1.2);
      bandVlak(ctx, m, h, T, stuk, band, [-10.6, y - hb / 2, 10.6, y + hb / 2 + 0.8], 0.3);
      for (const z of [-1, 1]) zachtVlak(ctx, ellips(z * 10.4, y + 0.6, 1.6, hb * 0.6), '#000000', 0.35, 0.8);
      zachtVlak(ctx, ellips(cx + 1.2, y + 1.6, rx + 1.4, ry + 1.4), '#000000', 0.4, 1.4);
      if (!h.dun && h.kast === 'rond') {                               // kroon aan de buitenkant
        const kr = new Path2D(); kr.rect(cx + rx + 0.8, y - 0.8, 1.6, 1.6); kr.bb = [cx + rx, y - 1, cx + rx + 2.6, y + 1];
        metaalVorm(ctx, kr, T, { lijn: 0.3 });
      }
      kastRand(ctx, m, h, T, cx, y, rx, ry, h.dun ? 0.7 : 1.2);
      wijzerplaat(ctx, m, h, T, stuk, cx, y, rx * 0.86, ry * 0.86);
      // het lichtpunt altijd onder de zoom van de mouw, zodat het ook op een kleine man zichtbaar blijft
      const gr = Math.max(0.5, R * 0.09), gf = Math.max(gr, 0.9 / Math.max(0.05, m.fijn || 1));
      glinster(ctx, m, cx - rx * 0.55, Math.max(y - ry * 0.6, tot + gf * 0.9), gr, T);
    });
  }
  function bandArm(ctx, m, stuk, def, s) {
    if (!welkeHand(m, s, 'armband') || handVormVan(m, s) === 'zak') return;
    const b = BAND[def.id];
    opPols(ctx, m, s, (tot) => bandOm(ctx, m, stuk, b, 0, Math.max(-1, tot + 1.4), 10.2, m.kant === 'zij'));
  }
  function horlogeGroot(ctx, m, stuk, def) {
    const h = HORLOGE[def.id], T = horlogeT(stuk, h);
    h._variant = stuk.variant;
    const R = 24, rx = h.kast === 'rechthoek' ? R * 0.84 : R, ry = R;
    const bb = h.dun ? 15 : 19;
    // band boven en onder, iets naar achteren lopend (perspectief)
    for (const s of [-1, 1]) {
      const p = glad([[-bb, s * (ry - 2)], [bb, s * (ry - 2)], [bb * 0.86, s * 50, 1], [-bb * 0.86, s * 50, 1]], false, 1);
      zachtVlak(ctx, K.verschoven(p, 2, 3), '#000000', 0.4, 3);
      bandVlak(ctx, m, h, T, stuk, p, [-bb, Math.min(s * ry, s * 50), bb, Math.max(s * ry, s * 50)], 0.9, 2.2);
      if (h.band === 'schakel' || h.band === 'pave') for (let y = ry + 4; y < 50; y += 6.4) lijn(ctx, lijnPad([[-bb * 0.95, s * y], [bb * 0.95, s * y]]), T.d, 0.5, 0.7);
      if (h.band === 'leer' || h.band === 'rubber' || h.band === 'stof') lijn(ctx, lijnPad([[-bb * 0.8, s * (ry + 4)], [bb * 0.8, s * (ry + 4)]]), '#000000', 0.4, 0.3);
    }
    zachtVlak(ctx, ellips(3, 4, rx + 5, ry + 5), '#000000', 0.45, 4);
    if (h.kast === 'rond') { const kr = new Path2D(); kr.roundRect(rx + 3, -3, 5, 6, 1.2); kr.bb = [rx + 3, -3, rx + 8, 3]; metaalVorm(ctx, kr, T, { lijn: 0.5 }); }
    kastRand(ctx, m, h, T, 0, 0, rx, ry, h.dun ? 2.4 : 4);
    wijzerplaat(ctx, m, h, T, stuk, 0, 0, rx * 0.84, ry * 0.84);
    glinster(ctx, m, -rx * 0.55, -ry * 0.72, 1.8, T);
  }
  function bandOm(ctx, m, stuk, b, x, y, bw, zij) {
    const T = metaalVan(stuk, 'goud');
    const boog = (dy) => [[x - bw, y + dy], [x, y + dy + 1.1], [x + bw, y + dy]];
    if (b.soort === 'kralen') {
      const kleur = /tijgeroog/.test(stuk.variant || '') ? '#8a5a26' : /hout/.test(stuk.variant || '') ? '#7a5634' : '#1b1b1e';
      const r = 1.5, n = Math.round(bw * 2 / (r * 1.9));
      for (let i = 0; i <= n; i++) {
        const t = i / n, xx = x - bw + t * bw * 2, yy = y + Math.sin(t * Math.PI) * 1.1;
        vlak(ctx, ellips(xx + 0.3, yy + 0.5, r, r), '#000000', 0.3);
        const p = ellips(xx, yy, r, r);
        vorm(ctx, p, tonen(kleur, { glans: 1 }), { kern: 0.7, rand: 0, lijn: 0.4, boven: 0.3 });
        if ((m.fijn || 1) * r > 1.2) vlak(ctx, ellips(xx - r * 0.35, yy - r * 0.4, r * 0.3, r * 0.25), '#ffffff', 0.55);
        if (/tijgeroog/.test(stuk.variant || '') && (m.fijn || 1) > 1.6) lijn(ctx, lijnPad([[xx - r * 0.7, yy + 0.2], [xx + r * 0.7, yy - 0.2]]), '#d6a050', 0.25, 0.6);
      }
      return;
    }
    const hb = b.soort === 'leer' ? 5 : b.soort === 'bangle' ? 3.6 : b.soort === 'glad' ? 3 : 2.6;
    const p = glad(boog(-hb / 2).concat(boog(hb / 2).reverse().map((q) => [q[0] + (q[0] > x ? 0.3 : -0.3), q[1]])), false, 1);
    const bb = [x - bw - 0.3, y - hb / 2, x + bw + 0.3, y + hb / 2 + 1.1];
    zachtVlak(ctx, K.verschoven(p, 0.4, 1.1), '#000000', 0.35, 1.1);
    if (b.soort === 'leer') {
      const kleur = /cognac/.test(stuk.variant || '') ? '#7a4422' : /bruin/.test(stuk.variant || '') ? '#4a2e1c' : '#1b1816';
      vorm(ctx, p, tonen(kleur, { glans: 0.8 }), { kern: 0.68, rand: 0, lijn: 0.6, binnen: (g, t) => {
        if ((m.fijn || 1) > 1.6) { lijn(g, lijnPad(boog(-hb / 2 + 0.7)), t.l, 0.2, 0.5); lijn(g, lijnPad(boog(hb / 2 - 0.7)), t.l, 0.2, 0.5); }
      } });
      const dk = ellips(zij ? x : x - bw * 0.35, y + 0.9, 1.3, 1.3);                // drukknoop
      metaalVorm(ctx, dk, METAAL.staal, { lijn: 0.3 });
      return;
    }
    metaalVorm(ctx, p, T, { hoek: 1.4, binnen: (g) => {
      if (b.soort === 'schakel' && (m.fijn || 1) > 1.4) for (let xx = x - bw; xx < x + bw; xx += 1.8) lijn(g, lijnPad([[xx, y - hb], [xx + 0.9, y + hb + 1]]), T.d, 0.3, 0.7);
    } });
    glinster(ctx, m, x - bw * 0.4, y - hb * 0.2 + 0.4, b.soort === 'bangle' ? 0.6 : 0.45, T);
  }
  function bandGroot(ctx, m, stuk, def) {
    // de armband plat van voren: een ellips (je kijkt schuin in de ring)
    const b = BAND[def.id], T = metaalVan(stuk, 'goud');
    const rx = 34, ry = 16, dik = b.soort === 'bangle' ? 7 : b.soort === 'leer' ? 10 : b.soort === 'glad' ? 5 : 4.5;
    if (b.soort === 'kralen') {
      const kleur = /tijgeroog/.test(stuk.variant || '') ? '#8a5a26' : /hout/.test(stuk.variant || '') ? '#7a5634' : '#1b1b1e';
      const n = 20;
      const volg = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; volg.push([Math.cos(a) * rx, Math.sin(a) * ry, Math.sin(a)]); }
      volg.sort((p, q) => p[2] - q[2]);
      for (const [xx, yy, z] of volg) {
        const r = 5.2 + z * 0.6, p = ellips(xx, yy, r, r);
        zachtVlak(ctx, ellips(xx + 1.4, yy + 2, r, r), '#000000', 0.35, 2);
        vorm(ctx, p, tonen(z < 0 ? donker(kleur, 0.25) : kleur, { glans: 1 }), { kern: 0.7, rand: 0, lijn: 0.6, boven: 0.3 });
        vlak(ctx, ellips(xx - r * 0.35, yy - r * 0.4, r * 0.3, r * 0.22), '#ffffff', 0.55);
      }
      return;
    }
    const kleurLeer = /cognac/.test(stuk.variant || '') ? '#7a4422' : /bruin/.test(stuk.variant || '') ? '#4a2e1c' : '#1b1816';
    // achterkant (binnenkant zichtbaar), dan voorkant
    const ringPad = (dy) => { const p = new Path2D(); p.ellipse(0, dy, rx, ry, 0, 0, Math.PI * 2); return p; };
    const achter = new Path2D(); achter.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2); achter.ellipse(0, dik, rx, ry, 0, Math.PI * 2, Math.PI, true); achter.closePath(); achter.bb = [-rx, -ry, rx, ry + dik];
    const voor = new Path2D(); voor.ellipse(0, 0, rx, ry, 0, 0, Math.PI); voor.ellipse(0, dik, rx, ry, 0, Math.PI, 0, true); voor.closePath(); voor.bb = [-rx, 0, rx, ry + dik];
    zachtVlak(ctx, K.verschoven(voor, 2, 4), '#000000', 0.45, 3);
    if (b.soort === 'leer') {
      vorm(ctx, achter, tonen(donker(kleurLeer, 0.3)), { kern: 0.6, rand: 0, lijn: 0.6 });
      vorm(ctx, voor, tonen(kleurLeer, { glans: 0.8 }), { kern: 0.7, rand: 0, lijn: 0.6 });
      metaalVorm(ctx, ellips(0, ry + dik / 2, 3, 3), METAAL.staal, { lijn: 0.4 });
      return;
    }
    metaalVorm(ctx, achter, { l: T.s, b: T.s, s: T.d, d: T.d, g: T.g }, { lijn: 0.6 });
    metaalVorm(ctx, voor, T, { hoek: 0.2, binnen: (g) => {
      if (b.soort === 'schakel') for (let a = 0.1; a < Math.PI; a += 0.16) { const xx = Math.cos(a) * rx; lijn(g, lijnPad([[xx, Math.sin(a) * ry - 1], [xx + 1.6, Math.sin(a) * ry + dik + 1]]), T.d, 0.8, 0.7); }
    } });
    void ringPad;
    glinster(ctx, m, -rx * 0.55, ry * 0.82 + dik * 0.3, 1.6, T);
  }

  /* ================================================================ ringen ==== */
  // Van voren: de rechterhand (links op het scherm, in het licht); de vingers zijn gekruld, je ziet de ring als een band dwars over
  // het eerste kootje. Vinger-ankers van PC5 (a.vingers) gaan voor; anders vanaf de pols en het anker `vinger`.
  const RING = {
    trouw: { vingers: ['ring'], soort: 'glad' },
    duim: { vingers: ['duim'], soort: 'glad', breed: 1.3 },
    zegel: { vingers: ['pink'], soort: 'zegel' },
    matring: { vingers: ['midden'], soort: 'mat', breed: 1.4 },
    pink: { vingers: ['pink'], soort: 'steen', steen: 'zwart' },
    gzegel: { vingers: ['pink'], soort: 'zegel' },
    onyx: { vingers: ['ring'], soort: 'steen', steen: 'zwart', groot: 1.3 },
    drieringen: { vingers: ['wijs', 'ring', 'pink'], soort: 'mix' },
    famring: { vingers: ['ring'], soort: 'wapen', groot: 1.35 },
    zwartdiamant: { vingers: ['ring'], soort: 'facet', steen: 'zwart' },
    peetvader: { vingers: ['pink'], soort: 'zegel', steen: 'zwart', groot: 1.45 },
  };
  // Het eerste kootje van elke vinger in het stelsel van de hand (zelfde maten als handVorm in man-lijf.js): [x, y, halve breedte].
  // vingers.l/.r van PC5 gaan voor als ze er zijn.
  function vingerIn(m, s, naam) {
    const a = m.a, k = s > 0 ? 'l' : 'r';
    if (a.vingers && a.vingers[k] && a.vingers[k][naam]) {
      // PC5 geeft wereldcoördinaten: terug naar het stelsel van de hand
      const v = a.vingers[k][naam], W = a.pols[k], E = a.elleboog[k];
      const d = Math.hypot(W[0] - E[0], W[1] - E[1]) || 1, u = [(W[0] - E[0]) / d, (W[1] - E[1]) / d];
      const sx = m.kant === 'zij' ? 1 : s, px = [u[1] * sx, -u[0] * sx], q = [v[0] - W[0], v[1] - W[1]];
      return { x: q[0] * px[0] + q[1] * px[1], y: q[0] * u[0] + q[1] * u[1], w: (v[2] || 2.6) + 0.2 };
    }
    const hv = handVormVan(m, s), vuist = hv === 'vuist' || hv === 'houd', grijp = hv === 'grijp';
    const lang = grijp ? 21 : vuist ? 22 : 25, y0 = lang + (vuist ? 2 : 3);
    const tab = { pink: [7.5, y0 + 0.6, 2.6], ring: [2.6, y0 + 2.2, 2.8], midden: [-2.4, y0 + 2.2, 2.8], wijs: [-7.2, y0 + 2.2, 2.4],
      duim: vuist ? [-12.6, 14, 3] : grijp ? [-15.5, 15, 3] : [-14.2, 17, 3.1] };
    const t = tab[naam];
    return { x: t[0], y: t[1], w: t[2] };
  }
  function ringOp(ctx, m, stuk, r, soort, v, z, groot) {
    const T = r.steen && soort !== 'mix' ? metaalVan(stuk, 'goud') : metaalVan(stuk, 'goud');
    const w = v.w * 1.06, hb = 1.15 * (r.breed || 1) * (groot ? 1 : 1);
    const x = v.x, y = v.y;
    const band = glad([[x - w, y - hb / 2], [x, y - hb / 2 + 0.5], [x + w, y - hb / 2], [x + w, y + hb / 2], [x, y + hb / 2 + 0.6], [x - w, y + hb / 2]], false, 1);
    zachtVlak(ctx, K.verschoven(band, 0.3, 0.7), '#000000', 0.4, 0.6);
    if (soort === 'mat') { vorm(ctx, band, tonen(/antraciet/.test(stuk.variant || '') ? '#3a3c40' : '#1d1e21'), { kern: 0.7, rand: 0, lijn: 0.5, boven: 0.4 }); return; }
    metaalVorm(ctx, band, T, { hoek: 1.4, lijn: 0.5 });
    const g = (r.groot || 1) * z;
    if (soort === 'zegel' || soort === 'wapen') {
      // plat blad bovenop de vinger, naar ons gedraaid
      const p = new Path2D(); p.roundRect(x - 2.2 * g, y - 1.8 * g, 4.4 * g, 3.4 * g, 0.9 * g); p.bb = [x - 2.2 * g, y - 1.8 * g, x + 2.2 * g, y + 1.6 * g];
      zachtVlak(ctx, K.verschoven(p, 0.4, 0.8), '#000000', 0.45, 0.6);
      metaalVorm(ctx, p, T, { lijn: 0.5 });
      if (r.steen) { const q = new Path2D(); q.roundRect(x - 1.5 * g, y - 1.2 * g, 3 * g, 2.2 * g, 0.4 * g); q.bb = [x - 1.5 * g, y - 1.2 * g, x + 1.5 * g, y + 1 * g]; vorm(ctx, q, tonen('#141518', { glans: 1 }), { kern: 0.6, rand: 0, lijn: 0.3, boven: 0.4 }); vlak(ctx, ellips(x - 0.7 * g, y - 0.6 * g, 0.45 * g, 0.3 * g), '#ffffff', 0.6); }
      else if (soort === 'wapen' && (m.fijn || 1) * g > 2) {
        const sch = glad([[x - 1.1 * g, y - 1.1 * g], [x + 1.1 * g, y - 1.1 * g], [x + 1.1 * g, y + 0.1 * g], [x, y + 1.1 * g], [x - 1.1 * g, y + 0.1 * g]], false, 1);
        lijn(ctx, sch, T.d, 0.25 * g, 0.9); lijn(ctx, lijnPad([[x - 1.1 * g, y - 0.3 * g], [x + 1.1 * g, y - 0.3 * g]]), T.d, 0.2 * g, 0.8);
      } else if ((m.fijn || 1) * g > 2) lijn(ctx, ellips(x, y - 0.1 * g, 1.3 * g, 1 * g), T.s, 0.2 * g, 0.7);
      glinster(ctx, m, x - 1.5 * g, y - 1.2 * g, 0.45, T);
      return;
    }
    if (soort === 'steen' || soort === 'facet') {
      const rr = 1.5 * g;
      metaalVorm(ctx, ellips(x, y - 0.2, rr + 0.6 * g, rr + 0.5 * g), T, { lijn: 0.4 });
      steen(ctx, m, x, y - 0.2, rr, r.steen || 'wit', 2);
      return;
    }
    glinster(ctx, m, x - w * 0.4, y - hb * 0.2, 0.45, T);
  }
  function ringArm(ctx, m, stuk, def, s) {
    if (!welkeHand(m, s, 'ring') || handVormVan(m, s) === 'zak') return;
    const r = RING[def.id];
    ctx.save();
    handAssen(ctx, m, s);
    r.vingers.forEach((n, i) => {
      const v = vingerIn(m, s, n);
      const soort = r.soort === 'mix' ? ['glad', 'zegel', 'steen'][i] : r.soort;
      ringOp(ctx, m, stuk, soort === 'steen' && r.soort === 'mix' ? Object.assign({}, r, { steen: 'wit' }) : r, soort, v, 0.9);
    });
    ctx.restore();
  }
  function ringGroot(ctx, m, stuk, def) {
    // de ring los, schuin van boven: een band in perspectief met het blad of de steen naar ons
    const r = RING[def.id], T = metaalVan(stuk, 'goud');
    const teken = (dx, dy, sch, soort) => {
      ctx.save(); ctx.translate(dx, dy); ctx.scale(sch, sch);
      const rx = 20, ry = 9, dik = soort === 'mat' ? 7 : 5.4;
      const achter = new Path2D(); achter.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2); achter.ellipse(0, dik, rx, ry, 0, Math.PI * 2, Math.PI, true); achter.closePath(); achter.bb = [-rx, -ry, rx, dik];
      const voor = new Path2D(); voor.ellipse(0, 0, rx, ry, 0, 0, Math.PI); voor.ellipse(0, dik, rx, ry, 0, Math.PI, 0, true); voor.closePath(); voor.bb = [-rx, 0, rx, ry + dik];
      const mm = Object.assign({}, m, { fijn: (m.fijn || 1) * sch });
      zachtVlak(ctx, K.verschoven(voor, 1.5, 3), '#000000', 0.45, 2.4);
      if (soort === 'mat') {
        const kl = /antraciet/.test(stuk.variant || '') ? '#3a3c40' : '#1d1e21';
        vorm(ctx, achter, tonen(donker(kl, 0.3)), { kern: 0.6, rand: 0, lijn: 0.5 }); vorm(ctx, voor, tonen(kl), { kern: 0.7, rand: 0, lijn: 0.5, boven: 0.4 });
      } else {
        metaalVorm(ctx, achter, { l: T.s, b: T.s, s: T.d, d: T.d, g: T.g }, { lijn: 0.5 });
        metaalVorm(ctx, voor, T, { hoek: 0.25 });
      }
      // het blad of de steen bovenop, vooraan
      if (soort === 'zegel' || soort === 'wapen') {
        const p = new Path2D(); p.roundRect(-9, ry - 8, 18, 13, 3); p.bb = [-9, ry - 8, 9, ry + 5];
        zachtVlak(ctx, K.verschoven(p, 1, 2.4), '#000000', 0.45, 2);
        metaalVorm(ctx, p, T, { lijn: 0.6 });
        if (r.steen) { const q = new Path2D(); q.roundRect(-6.4, ry - 5.6, 12.8, 8.4, 1.4); q.bb = [-6.4, ry - 5.6, 6.4, ry + 2.8]; vorm(ctx, q, tonen('#141518', { glans: 1 }), { kern: 0.6, rand: 0, lijn: 0.4, boven: 0.45 }); vlak(ctx, ellips(-3, ry - 3.6, 2.4, 1.2), '#ffffff', 0.55); }
        else if (soort === 'wapen') {
          const sch2 = glad([[-4.4, ry - 5.6], [4.4, ry - 5.6], [4.4, ry - 0.8], [0, ry + 3], [-4.4, ry - 0.8]], false, 1);
          zachtVlak(ctx, K.verschoven(sch2, 0.6, 0.6), T.d, 0.7, 0.4); vlak(ctx, sch2, T.b); lijn(ctx, sch2, T.l, 0.4, 0.7);
          lijn(ctx, lijnPad([[-4.4, ry - 2.6], [4.4, ry - 2.6]]), T.d, 0.6, 0.8); lijn(ctx, lijnPad([[0, ry - 5.6], [0, ry + 3]]), T.d, 0.5, 0.6);
        } else lijn(ctx, ellips(0, ry - 1.6, 5, 3.6), T.s, 0.6, 0.8);
        glinster(ctx, mm, -6, ry - 6, 0.9, T);
      } else if (soort === 'steen' || soort === 'facet') {
        metaalVorm(ctx, ellips(0, ry - 1, 7.4, 5.4), T, { lijn: 0.5 });
        steen(ctx, mm, 0, ry - 1.4, 5.6, r.steen || 'wit', 0.4);
      } else glinster(ctx, mm, -10, ry + 1.4, 0.9, T);
      ctx.restore();
    };
    if (r.soort === 'mix') { teken(-26, -8, 0.85, 'glad'); teken(22, -10, 0.85, 'zegel'); teken(0, 18, 0.85, 'steen'); return; }
    teken(0, -4, 1.6, r.soort === 'glad' && def.id === 'duim' ? 'glad' : r.soort);
  }

  /* ================================================================ aanmelden ==== */
  for (const id of Object.keys(KETTING)) meld(id, { plek: 'nek', voor: kettingVoor, zij: () => {}, arm: kettingArm, groot: kettingGroot, kader: [-70, 60, 140, 140] });
  for (const id of ['das', 'streepdas', 'zijdedas']) meld(id, { plek: 'nek', laag: 34, voor: dasVoor, zij: dasZij, kader: [-34, 96, 68, 92] });
  meld('vlinder', { plek: 'nek', laag: 34, voor: vlinderVoor, zij: vlinderZij, kader: [-18, 96, 36, 30] });
  for (const id of ['bandana', 'gebreid', 'sjaal']) meld(id, { plek: 'nek', laag: 55, voor: sjaalVoor, zij: sjaalZij, kader: [-56, 92, 112, 112] });
  for (const id of Object.keys(OOR)) meld(id, { plek: 'oor', voor: oorVoor, zij: oorZij, groot: oorGroot });
  for (const id of Object.keys(GRILL)) meld(id, { plek: 'mond', voor: grillVoor, zij: grillZij, groot: grillGroot });
  for (const id of Object.keys(HORLOGE)) meld(id, { plek: 'pols', arm: horlogeArm, groot: horlogeGroot }, HORLOGE);
  for (const id of Object.keys(BAND)) meld(id, { plek: 'pols', laag: 85, arm: bandArm, groot: bandGroot }, BAND);
  for (const id of Object.keys(RING)) meld(id, { plek: 'ring', arm: ringArm, groot: ringGroot }, RING);
  // de snitnamen uit de catalogus (voor een stuk dat hier geen eigen id heeft; ook in plaats van de voorbeelden van PC5)
  meld('ketting', { std: 'dunketting', plek: 'nek', voor: kettingVoor, zij: () => {}, arm: kettingArm, groot: kettingGroot, kader: [-70, 60, 140, 140] }, KETTING);
  meld('horloge', { std: 'regent', plek: 'pols', arm: horlogeArm, groot: horlogeGroot }, HORLOGE);
  meld('band', { std: 'armband', plek: 'pols', arm: bandArm, groot: bandGroot }, BAND);
  meld('ring', { std: 'trouw', plek: 'ring', arm: ringArm, groot: ringGroot }, RING);
  meld('grill', { std: 'grill', plek: 'mond', voor: grillVoor, zij: grillZij, groot: grillGroot }, GRILL);
  meld('oorring', { std: 'oorring', plek: 'oor', voor: oorVoor, zij: oorZij, groot: oorGroot }, OOR);
  meld('oorknop', { std: 'knopje', plek: 'oor', voor: oorVoor, zij: oorZij, groot: oorGroot }, OOR);

  /* ================================================================ los beeld voor winkel en Uitrusting ==== */
  // Man.stukBeeld(ctx, stuk, {x, y, breedte, hoogte, trap}) tekent één stuk groot en los (zonder de man) in het vak.
  // Stukken zonder eigen `groot` (dassen, sjaals, hoofddeksels, brillen) tekenen hun vooraanzicht in hun `kader`.
  // Man.stukDoek(stuk, px, dpr) geeft een vierkant canvas (OffscreenCanvas waar het kan).
  function stukBeeld(ctx, stuk, o) {
    const def = DEFS[stuk.id] || (Man.hoofddeksel && Man.hoofddeksel.DEFS[stuk.id]);
    if (!def) return false;
    const b = o.breedte || 128, h = o.hoogte || b, trap = o.trap == null ? 1 : o.trap;
    const kader = def.groot ? [-50, -50, 100, 100] : (def.kader || [-60, -20, 120, 120]);
    const sch = Math.min(b / kader[2], h / kader[3]);
    const L = Man.LEEFTIJD[trap];
    ctx.save();
    ctx.beginPath(); ctx.rect(o.x || 0, o.y || 0, b, h); ctx.clip();
    ctx.translate((o.x || 0) + (b - kader[2] * sch) / 2 - kader[0] * sch, (o.y || 0) + (h - kader[3] * sch) / 2 - kader[1] * sch);
    ctx.scale(sch, sch);
    const m = { L, trap, kant: 'voor', spec: Man.normaal ? Man.normaal({ leeftijd: trap }) : {}, huid: Man.HUID.h05, fijn: K.schaal(ctx), los: true };
    m.a = Man.ankers(L, 'voor');
    if (def.groot) def.groot(ctx, m, stuk, def); else def.voor(ctx, m, stuk, def);
    ctx.restore();
    return true;
  }
  function stukDoek(stuk, px, dpr) {
    const d = dpr || 1, n = Math.round((px || 128) * d);
    const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(n, n) : Object.assign(document.createElement('canvas'), { width: n, height: n });
    const g = c.getContext('2d'); g.scale(d, d);
    stukBeeld(g, stuk, { x: 0, y: 0, breedte: px || 128, hoogte: px || 128 });
    return c;
  }

  Man.sieraad = { _dbg: { ringOp, vingerIn, handAssen, welkeHand, handVormVan }, DEFS, METAAL, metaalVan, metaalVorm, glinster, steen, pave, schakels, langs, meld, stofKleur, A, oudVan, minW,
    KETTING, HORLOGE, BAND, RING, OOR, GRILL };
  Man.stukBeeld = stukBeeld;
  Man.stukDoek = stukDoek;
  void rgba;
}(typeof globalThis !== 'undefined' ? globalThis : this));
