/* Persoon: haar, baard, hoofdbedekking en hoedprofielen (M3-03; ontwerp 06 v2 §1.2, §3.4, §3.7; advies 06-03 §3.2, §3.3, §3.4,
 * §3.7; advies 06-10 regels 3 tot 7).
 *
 *   Persoon.haar.teken(V, k, spec, G, T, stm, {hoed})   tekent kapsel, baard en hoofdbedekking (G komt uit gezicht.js)
 *   Persoon.haar.hoedProfiel(spec, soort)               hoe een hoed (pet, muts, hoed, capuchon, helm) zich aan het haar aanpast
 *   Persoon.haar.KAPSELS_GETEKEND                       de kapsels met een eigen tekening (de 20 van de lancering)
 *
 * Regels: omtrek alleen op het buitensilhouet, nooit langs de haarlijn (daar een zachte overgang naar de huidschaduw); haar
 * heeft vorm uit lokken en volume, licht en schaduw in twee tinten per haarkleur (schaduw s en d, licht h en glans gl);
 * steil en golvend glanzen in een band die de stroming volgt, krullend en kroes zijn mat met een lichte kruin en krullen of
 * korrel met een eigen silhouet (geen kap). Scheidingen zijn huid. De hoed past zich aan het haar aan, het haar verdwijnt
 * nooit stil. Lokale hoofdeenheden zoals in gezicht.js: (0,0) midden, kruin −26, kin +26, + is omlaag.
 */
(function (wortel) {
  'use strict';
  const NODE = typeof module === 'object' && module && module.exports;
  const L = NODE ? require('./persoon-lijst.js') : (wortel.OW || {}).Persoon;
  if (!L || !L._hulp) throw new Error('haar: laad eerst persoon-lijst.js');
  const { mix, tonenHaar, tonenStof, tonenVlak, glad, ellips, pad, lerp, ruis, hash, F, S, verschuif } = L._hulp;

  const VOLUME = { steil: 1, golvend: 1.05, krullend: 1.15, kroes: 1.25 };
  const GLANST = (tex) => tex === 'steil' || tex === 'golvend';

  /* ================================================================ hoedprofielen ==== */
  // Advies 03 §3.7: per profiel wat er onder een pet, muts, hoed of capuchon van het haar overblijft.
  const PROFIEL = {
    plat: { pet: 'rand', muts: 'rand', hoed: 'rand', capuchon: 'weg', schaal: 1 },
    kort: { pet: 'kort', muts: 'kort', hoed: 'kort', capuchon: 'pony', schaal: 1 },
    volume: { pet: 'puilt', muts: 'puilt', hoed: 'puilt', capuchon: 'rand', schaal: 1.08, muts: 'puilt', mutsHoog: 1.25, helm: false },
    lang: { pet: 'valt', muts: 'valt', hoed: 'valt', capuchon: 'voor', schaal: 1 },
    staart: { pet: 'staart', muts: 'knotLaag', hoed: 'knotLaag', capuchon: 'weg', schaal: 1 },
  };
  function hoedProfiel(spec, soort) {
    const pr = spec.haar.hoedprofiel, p = PROFIEL[pr] || PROFIEL.kort;
    const hb = spec.haar.hoofdbedekking ? spec.haar.hoofdbedekking.soort : null;
    // hoofdband en bandana passen onder een pet, helm of capuchon; durag onder helm en capuchon; beanie en wikkel zijn zelf
    // al een hoofddeksel en gaan met geen enkele hoed samen
    const samen = !hb || (hb === 'hoofdband' || hb === 'bandana' ? ['pet', 'helm', 'capuchon'].includes(soort) : hb === 'durag' ? ['helm', 'capuchon'].includes(soort) : false);
    return { profiel: pr, haar: p[soort] || 'kort', schaal: soort === 'muts' && pr === 'volume' ? 1.08 : p.schaal,
      hoogte: soort === 'muts' && pr === 'volume' ? 1.25 : 1, kiesbaar: !(soort === 'helm' && pr === 'volume') && samen,
      knot: pr === 'staart' && soort !== 'pet' ? 'laag' : null, samenMetBedekking: samen };
  }

  /* ================================================================ vormhulp ==== */
  // Rand met textuur: steil glad, golvend golf, krullend schulpen, kroes fijne onregelmatige schulpen. Bulten wijzen weg van
  // het hoofdmidden (iets onder het midden). `schaal` maakt de krullen groter (afro, baard).
  let STAP_F = 1;      // op lod laag grovere krullen (detail volgt maat): gezet door teken()
  function rafel(pts, tex, zaad, schaal) {
    if (tex === 'steil') return pts;
    const sc = (schaal || 1) * STAP_F;
    const stap = (tex === 'golvend' ? 5.5 : tex === 'krullend' ? 4.2 : 3.4) * sc, amp = (tex === 'golvend' ? 0.6 : tex === 'krullend' ? 0.9 : 0.7) * sc;
    const uit = []; let n = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / stap));
      for (let j = 0; j < m; j++) {
        const t = j / m, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t), cy = y - 4, ln = Math.hypot(x, cy) || 1;
        const nx = x / ln, ny = cy / ln;
        if (tex === 'golvend') uit.push([x + nx * amp * Math.sin(n * 1.6), y + ny * amp * Math.sin(n * 1.6)]);
        else {
          // ronde lob: dal, twee toppunten, zodat het silhouet uit krullen bestaat en niet uit stekels
          const a2 = amp * (0.8 + ruis(n, zaad) * 0.35), dx = (b[0] - a[0]) / l * stap, dy = (b[1] - a[1]) / l * stap;
          uit.push([x - nx * amp * 0.1, y - ny * amp * 0.1]);
          uit.push([x + dx * 0.3 + nx * a2, y + dy * 0.3 + ny * a2], [x + dx * 0.7 + nx * a2 * 0.9, y + dy * 0.7 + ny * a2 * 0.9]);
        }
        n++;
      }
    }
    uit.push(pts[pts.length - 1]);
    return uit;
  }
  // Onderkant van los haar als lokken met punten (geen gordijnrand): van (x0,y0) naar (x1,y1), n lokken.
  function punten(x0, y0, x1, y1, n, diep, zaad, tex) {
    const uit = [];
    const k = tex === 'kroes' || tex === 'krullend';
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = lerp(x0, x1, t), y = lerp(y0, y1, t);
      if (i > 0) {
        const tm = (i - 0.5) / n;
        uit.push([lerp(x0, x1, tm) + (ruis(i, zaad) - 0.5) * 1.2, lerp(y0, y1, tm) + (k ? 0.8 : diep) * (0.6 + ruis(i + 4, zaad) * 0.7), k ? 0 : 1]);
      }
      uit.push([x, y - (i > 0 && i < n ? (k ? 0.6 : diep * 0.35) : 0)]);
    }
    return uit;
  }

  /* ================================================================ teken ==== */
  // Detail volgt maat (ronde 4): op lod hoog worden fijne lijnen schermpixels (zie gezicht.js fijn()); ook wat haar en baard
  // op de huid leggen (G.huidIn).
  function fijn(V, i0, extra) {
    if (V.lodG < 2) return;
    const zet = (it) => { if (it.t === 's' && it.px == null && !it.dash && it.w > 0 && it.w <= 1.25) it.px = Math.max(0.75, Math.round(it.w * 23) / 10); };
    for (let i = i0; i < V.items.length; i++) { const it = V.items[i]; zet(it); if (it.in) it.in.forEach(zet); }
    if (extra) extra.forEach(zet);
  }
  function teken(V, k, spec, G, T, stm, o) {
    const i0 = V.items.length;
    tekenVoor(V, k, spec, G, T, stm, o);
    fijn(V, i0, G && G.huidIn);
  }
  function tekenVoor(V, k, spec, G, T, stm, o) {
    o = o || {};
    const h = spec.haar, hb = h.hoofdbedekking;
    const c = maakCtx(V, k, spec, G, T);
    STAP_F = c.laag ? 2.6 : 1;
    baard(c);
    if (hb && (hb.soort === 'wikkel' || hb.soort === 'durag')) { bedekking(c, hb); return; }
    // capuchon als hoofdbedekking (11 dec, i.p.v. de wikkel): het haar blijft aan de voorkant zichtbaar onder de rand
    if (hb && hb.soort === 'capuchon') {
      const pr = hoedProfiel(spec, 'capuchon');
      c.hoed = Object.assign({}, pr, { haar: pr.haar === 'weg' ? 'rand' : pr.haar === 'voor' ? 'valt' : pr.haar });
      c.hoedSoort = 'capuchon';
      kapsel(c);
      hoofddeksel(c, 'capuchon', hb.kleur.c, 'bedekking');
      return;
    }
    // beanie en bandana: het haar volgt het hoedprofiel (zoals onder een muts of pet); hoofdband: het haar blijft zoals het is
    if (hb && hb.soort !== 'hoofdband') {
      const als = hb.soort === 'beanie' ? 'muts' : 'pet';
      c.hoed = hoedProfiel(spec, als); c.hoedSoort = als;
      kapsel(c);
      if (hb.soort === 'beanie') hoofddeksel(c, 'muts', hb.kleur.c, 'bedekking');
      else bedekking(c, hb);
      return;
    }
    if (hb) { kapsel(c); bedekking(c, hb); return; }
    const hoed = o.hoed && ['pet', 'muts', 'hoed', 'capuchon', 'helm'].includes(o.hoed) ? o.hoed : null;
    c.hoed = hoed ? hoedProfiel(spec, hoed) : null;
    c.hoedSoort = hoed;
    kapsel(c);
    // een echte hoed uit de snitfamilie (snit/hoed.js) tekent zichzelf; dan alleen het haar aanpassen
    if (hoed && !o.snitHoed) hoofddeksel(c, hoed, o.hoedKleur);
  }

  function maakCtx(V, k, spec, G, T) {
    const h = spec.haar, H = k.H, lg = V.lodG;
    const c = { V, k, spec, G, T, H, lg, mid: lg >= 1, hoog: lg >= 2, laag: lg === 0, sk: T.huid, B: G.B, tex: h.textuur, kap: h.kapsel,
      vol: VOLUME[h.textuur], ht: tonenHaar(h.kleur), zaad: hash(spec.persoon) % 97 };
    c.HP = (pts) => pts.map(([x, y, s]) => { const q = H(x, y); if (s) q.push(1); return q; });
    c.gl = (pts, dicht, t) => glad(c.HP(pts), dicht, t);
    c.el = (x, y, rx, ry) => ellips(x, y, rx, ry, H);
    c.inham = spec.lijf.figuur === 'm' && G.ld >= 2 ? 1.5 : 0;
    c.grijs = h.tint === 'grijze-slapen' ? mix(c.ht.b, '#c4c0ba', L._hulp.L_van(c.ht.b) > 0.7 ? 0.3 : 0.62) : null;
    return c;
  }

  /* ---------------------------------------------------------------- bouwstenen ---- */
  // Een haarmassa: textuurrand buiten (met omtrek), haarlijn binnen (zonder omtrek), en een zachte overgang op de huid.
  function massa(c, laag, buiten, haarlijn, inn, opt) {
    opt = opt || {};
    const bt = opt.glad ? buiten : rafel(buiten, c.tex, c.zaad, opt.schaal);
    const hl = haarlijn && c.mid && !opt.strak ? zachteLijn(haarlijn, c) : haarlijn || [];
    const d = c.gl(bt.concat(hl), true, 0.85);
    if (haarlijn && haarlijn.length > 2 && laag === 'haar-voor') overgang(c, haarlijn);
    const lijnD = c.gl(bt, false, 0.85);
    return c.V.vorm(laag, d, c.ht, Object.assign({ sx: 4, sy: 1.6, hx: 1.3, hy: 1, lod: c.lg, lijnD, in: inn.concat([randLicht(c, lijnD, c.ht.r, 1.4)]).filter(Boolean) }, opt.vorm || {}, { rw: 0 }));
  }
  // Randlicht langs het buitensilhouet: de lijn naar links verschoven, binnen het knippad blijft alleen de rechterkant over.
  function randLicht(c, lijnD, kl, w) {
    if (c.laag || !lijnD) return null;
    return S(verschuif(lijnD, -(w || 1.2) * 0.7, -0.25), kl, (w || 1.2), 0.55);
  }
  // Haarlijn met kleine piekjes (haartjes), zodat de rand niet als een kap leest.
  function zachteLijn(pts, c) {
    if (c.tex === 'kroes') return rafel(pts, 'kroes', c.zaad + 3, 0.45);
    const uit = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      uit.push(a);
      for (let j = 1; j < 3; j++) { const t = j / 3; uit.push([lerp(a[0], b[0], t) + (ruis(i * 3 + j, c.zaad) - 0.5) * 0.5, lerp(a[1], b[1], t) + (j % 2 ? 0.55 : -0.1)]); }
    }
    uit.push(pts[pts.length - 1]);
    return uit;
  }
  // Overgang van haar naar huid: schaduw van het haar op het voorhoofd, in het knippad van het gezicht (geen lijn).
  function overgang(c, haarlijn) {
    const d = c.gl(haarlijn, false, 0.85);
    const inn = c.G.huidIn;
    if (!inn) return;
    inn.push(S(verschuif(d, 0, 0.9), c.sk.s, c.laag ? 2.4 : 2.8, 0.42));
    if (c.mid) inn.push(S(verschuif(d, 0, 0.5), mix(c.sk.s, c.ht.b, 0.45), 1.1, 0.4));
  }
  // Strengen langs gidsen (elke gids een lijst van 4 punten, root tot punt). Geeft scheidingen (s, d) en glans (h, gl).
  function strengen(c, gidsen, n, opt) {
    opt = opt || {};
    if (c.laag) return [];
    const scheid = [], glans = [], diep = [];
    const golf = c.tex === 'golvend' ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * (gidsen.length - 1), a = Math.min(gidsen.length - 2, Math.floor(t)), u = t - a;
      const jit = (ruis(i, c.zaad) - 0.5) * 1.1;
      let cur = gidsen[a].map((p, j) => [lerp(p[0], gidsen[a + 1][j][0], u) + jit * (j / 3), lerp(p[1], gidsen[a + 1][j][1], u)]);
      if (golf) cur = cur.map(([x, y], j) => [x + (j ? Math.sin(j * 2.1 + i) * 0.9 : 0), y]);
      const van = 0.12 + ruis(i + 20, c.zaad) * 0.25, tot = 0.75 + ruis(i + 40, c.zaad) * 0.25;
      const sub = deel(cur, van, tot);
      (i % 3 === 1 ? diep : scheid).push(c.gl(sub, false));
      if (opt.glans !== false && GLANST(c.tex) && i % 3 === 0) glans.push(c.gl(deel(cur, 0.12 + ruis(i + 7, c.zaad) * 0.08, 0.38 + ruis(i + 8, c.zaad) * 0.08).map(([x, y]) => [x - 0.4, y]), false));
    }
    const licht = L._hulp.L_van(c.ht.b) > 0.55;
    const uit = [S(scheid.join(''), licht ? mix(c.ht.s, c.ht.d, 0.5) : c.ht.s, c.hoog ? 0.6 : 0.75, licht ? 0.75 : 0.6), S(diep.join(''), licht ? c.ht.d : mix(c.ht.s, c.ht.d, 0.5), c.hoog ? 0.7 : 0.85, licht ? 0.7 : 0.5)];
    if (glans.length) uit.push(S(glans.join(''), c.ht.h, 2.2, licht ? 0.22 : 0.3), S(glans.join(''), c.ht.gl, 0.7, licht ? 0.25 : 0.45));
    return uit;
  }
  // Taps vlak langs een kromme (punten in lokale eenheden): breedte w, van fractie a tot b, dun aan beide uiteinden (wortel
  // spits, midden vol, punt spits) of met `stomp` alleen aan het eind spits. m = aantal monsterpunten.
  function taps(c, cur, w, a, b, m, stomp) {
    const op = monsterOp(cur), L1 = [], R1 = [];
    m = m || 5;
    for (let j = 0; j <= m; j++) {
      const u = j / m, t = lerp(a, b, u), p = op(t), q = op(Math.min(1, t + 0.02)), r = op(Math.max(0, t - 0.02));
      let nx = -(q[1] - r[1]), ny = q[0] - r[0]; const ln = Math.hypot(nx, ny) || 1; nx /= ln; ny /= ln;
      const ww = w * 0.5 * (typeof stomp === 'function' ? stomp(u) : stomp ? Math.min(1, (1 - u) * 1.6 + 0.08) : Math.pow(Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, u))), 0.7));
      L1.push([p[0] + nx * ww, p[1] + ny * ww]); R1.push([p[0] - nx * ww, p[1] - ny * ww]);
    }
    return c.gl(L1.concat(R1.reverse()), true, 0.8);
  }
  function monsterOp(cur) {
    return (t) => { const s = t * (cur.length - 1), i = Math.min(cur.length - 2, Math.floor(s)), u = s - i; return [lerp(cur[i][0], cur[i + 1][0], u), lerp(cur[i][1], cur[i + 1][1], u)]; };
  }
  // Kromme nummer i van n tussen de gidsen (met een beetje toeval), zoals in strengen().
  function gidsKromme(c, gidsen, i, n, golf) {
    const t = (i + 0.5) / n * (gidsen.length - 1), a = Math.min(gidsen.length - 2, Math.floor(t)), u = t - a;
    const jit = (ruis(i, c.zaad) - 0.5) * 1.1;
    let cur = gidsen[a].map((p, j) => [lerp(p[0], gidsen[a + 1][j][0], u) + jit * (j / 3), lerp(p[1], gidsen[a + 1][j][1], u)]);
    if (golf) cur = cur.map(([x, y], j) => [x + (j ? Math.sin(j * 2.1 + i) * 0.9 : 0), y]);
    return cur;
  }
  // Lokken (ronde 4) voor glad haar: in plaats van een gladde helm met strepen. Per lok een taps vlak; de spleten tussen de
  // lokken zijn donker (de onderlaag), elke tweede lok ligt iets in de schaduw, een lichte toplaag vormt samen een glansband die
  // de stroming volgt. Op lod hoog fijne haren en glanslijntjes in schermpixels. Alles per soort in één pad (weinig opdrachten).
  function lokken(c, gidsen, n, opt) {
    opt = opt || {};
    if (c.laag) return [];
    const ht = c.ht, lichtH = L._hulp.L_van(ht.b) > 0.55, golf = c.tex === 'golvend';
    const w0 = opt.breed || 2.8, top0 = opt.top != null ? opt.top : 0.1;
    let spleet = '', schaduw = '', top = '', glans = '', haren = '';
    for (let i = 0; i < n; i++) {
      const cur = gidsKromme(c, gidsen, i, n, golf), r1 = ruis(i + 90, c.zaad), r2 = ruis(i + 130, c.zaad);
      if (i % 2) schaduw += taps(c, cur, w0 * (0.8 + r1 * 0.5), 0.06 + r2 * 0.12, 1, 5);
      // spleet: begint dun onder de toplaag en wordt naar de punten dieper
      spleet += taps(c, cur.map(([x, y]) => [x + w0 * 0.45, y]), 0.55 + r1 * 0.5, 0.22 + r2 * 0.2, 0.98, 4, true);
      if (i % 3 !== 2) {
        const a = top0 + r2 * 0.08, b = a + 0.2 + r1 * 0.14;
        top += taps(c, cur.map(([x, y]) => [x - 0.3, y]), w0 * (0.42 + r1 * 0.25), a, b, 4);
        if (c.hoog) glans += c.gl(deel(cur, a + 0.04, b - 0.05).map(([x, y]) => [x - 0.5, y]), false);
      }
      if (c.hoog) haren += c.gl(deel(cur, 0.1 + r1 * 0.3, 0.6 + r2 * 0.4).map(([x, y], j) => [x + (r2 - 0.5) * 1.6 + j * 0.1, y]), false);
    }
    const uit = [F(schaduw, ht.s, lichtH ? 0.5 : 0.4), F(spleet, lichtH ? ht.d : mix(ht.d, '#000000', 0.25), lichtH ? 0.6 : 0.55),
      F(top, ht.h, lichtH ? 0.5 : 0.42)];
    if (c.hoog) uit.push(S(haren, lichtH ? ht.s : ht.d, 0.3, 0.5, { px: 0.8 }), S(haren ? verschuif(haren, -0.7, 0) : '', ht.h, 0.3, 0.35, { px: 0.7 }), S(glans, ht.gl, 0.4, lichtH ? 0.55 : 0.7, { px: 1.1 }));
    return uit.filter((x) => x.d);
  }
  // Losse plukjes buiten het silhouet (lod midden en hoog): korte bogen die uit de rand steken, niet geknipt.
  function plukjes(c, laag, punten0, kl) {
    if (c.laag || !punten0.length) return;
    let d = '';
    // een boogje dat uit de rand komt, opzij buigt en terugvalt (zoals een los haar), geen sprietje recht omhoog
    for (const [x, y, dx, dy] of punten0) d += pad(c.H).M(x - dx * 0.5, y + 1.6).Q(x + dx * 0.6, y + Math.min(dy, 0) - 0.9, x + dx * 1.3, y + Math.max(dy, 0) + 0.8).d;
    c.V.lijn(laag, d, kl || c.ht.b, c.hoog ? 0.4 : 0.5, 0.85, null, c.hoog ? { px: 0.9 } : null);
  }

  // Stuk van een kromme (4 punten) tussen fractie a en b, als 4 punten.
  function deel(cur, a, b) {
    const op = (t) => { const s = t * (cur.length - 1), i = Math.min(cur.length - 2, Math.floor(s)), u = s - i; return [lerp(cur[i][0], cur[i + 1][0], u), lerp(cur[i][1], cur[i + 1][1], u)]; };
    return [op(a), op(lerp(a, b, 0.33)), op(lerp(a, b, 0.66)), op(b)];
  }
  // Krullen of korrel in een gebied (ellips), elk met een schaduwboog rechtsonder en een lichtboog linksboven.
  function krullen(c, cx, cy, rx, ry, n, r0, zaadExtra, binnen) {
    if (c.laag) return [F(c.el(cx - rx * 0.25, cy - ry * 0.35, rx * 0.55, ry * 0.4), c.ht.h, 0.28)];
    let sch = '', lic = '', kor = '';
    const kroes = c.tex === 'kroes', z = c.zaad + (zaadExtra || 0);
    for (let i = 0; i < n; i++) {
      const a = ruis(i, z) * Math.PI * 2, rr = Math.sqrt(ruis(i + 31, z));
      const x = cx + Math.cos(a) * rx * rr, y = cy + Math.sin(a) * ry * rr;
      if (binnen && !binnen(x, y)) continue;
      const r = r0 * (0.75 + ruis(i + 61, z) * 0.6);
      if (kroes) {
        sch += pad(c.H).M(x - r, y).Q(x - r * 0.2, y + r * 1.3, x + r, y + r * 0.1).d;
        if (i % 2 === 0) lic += pad(c.H).M(x - r * 0.9, y - r * 0.2).Q(x - r * 0.2, y - r * 1.2, x + r * 0.6, y - r * 0.6).d;
        if (c.hoog && i % 3 === 0) kor += ellips(x + r * 0.4, y - r * 0.1, r * 0.22, r * 0.22, c.H);
      } else {
        sch += pad(c.H).M(x - r, y - r * 0.2).Q(x - r * 0.6, y + r * 1.2, x + r * 0.7, y + r * 0.7).Q(x + r * 1.2, y + r * 0.1, x + r * 0.5, y - r * 0.5).d;
        lic += pad(c.H).M(x - r * 0.8, y - r * 0.1).Q(x - r * 0.5, y - r * 1.1, x + r * 0.4, y - r * 0.9).d;
      }
    }
    const uit = [S(sch, c.ht.d, kroes ? 0.6 : 0.75, 0.7), S(lic, c.ht.h, kroes ? 0.55 : 0.75, 0.6)];
    if (kor) uit.push(F(kor, c.ht.h, 0.5));
    // matte lichte kruin
    uit.unshift(F(c.el(cx - rx * 0.3, cy - ry * 0.45, rx * 0.6, ry * 0.42), c.ht.h, 0.22));
    return uit;
  }
  // Glans op glad haar zonder strengen (lod laag) of mat licht op krul en kroes.
  function kruinLicht(c, y0, br) {
    if (GLANST(c.tex)) return [F(pad(c.H).M(-c.B * br, y0 + 3.4).Q(-c.B * 0.25, y0 - 2.2, c.B * 0.6 * br, y0 + 0.8).Q(-c.B * 0.2, y0 + 0.2, -c.B * br, y0 + 3.4).Z().d, c.ht.h, c.laag ? 0.5 : 0.35)];
    return [F(c.el(-c.B * 0.3, y0 + 1, c.B * 0.55, 3.4), c.ht.h, 0.26)];
  }
  // Grijze slapen, uitgroei en lichte punten (haar.tint).
  function tintIn(c, y0, y1) {
    const t = c.spec.haar.tint, uit = [];
    if (t === 'grijze-slapen' && c.grijs) for (const sg of [-1, 1]) uit.push(F(c.el(sg * (c.B + 0.5), -6, 4.2, 9), c.grijs, 0.85));
    if (t === 'uitgroei') uit.push(F(c.el(0, -24, c.B * 0.9, 5), tonenHaar(c.spec.haar.natuur).b, 0.7));
    if (t === 'punten' && y1 != null && y1 > 6) uit.push(F(pad(c.H).M(-c.B - 12, y1 - 10).L(c.B + 12, y1 - 10).L(c.B + 12, y1 + 6).L(-c.B - 12, y1 + 6).Z().d, mix(c.ht.b, '#f0dca8', 0.55), 0.7));
    return uit;
  }
  // Geschoren of heel kort haar: tint over de huid met een zachte rand en korrel, geen omtrek.
  function kortGeschoren(c, buiten, lijn, kracht) {
    const { sk, ht } = c;
    const d = c.gl(buiten.concat(lijn), true, 0.85);
    const tint = mix(sk.b, ht.b, kracht);
    c.V.vlak('haar-voor', d, tint, 0.92);
    // zachte rand: de laag nog eens iets kleiner en donkerder, zodat de rand naar de huid verloopt
    if (c.mid) {
      const binnen = c.gl(buiten.map(([x, y]) => [x * 0.94, y + (y > -12 ? 0 : 0.6)]).concat(lijn.map(([x, y]) => [x * 0.96, y - 1.1])), true, 0.85);
      c.V.vlak('haar-voor', binnen, mix(sk.b, ht.b, Math.min(1, kracht + 0.15)), 0.6);
      let kor = '';
      for (let i = 0; i < (c.hoog ? 90 : 46); i++) {
        const x = (ruis(i, c.zaad) * 2 - 1) * (c.B - 1), y = -25 + ruis(i + 50, c.zaad) * 22;
        if (y > -15.5 + Math.pow(Math.abs(x) / c.B, 2) * 5 && Math.abs(x) < c.B - 3) continue;
        kor += ellips(x, y, 0.28, 0.28, c.H);
      }
      c.V.vlak('haar-voor', kor, ht.d, 0.45);
    }
    c.V.vlak('haar-voor', c.el(-4.8, -21.5, 4.6, 2), mix(tint, sk.gl, 0.5), 0.35);
  }

  /* ================================================================ kapsels ==== */
  const KAPSELS_GETEKEND = ['kaal', 'millimeter', 'kalend', 'fade', 'kort-klassiek', 'zijscheiding', 'undercut', 'krullen-kort', 'kort-natuurlijk',
    'bob', 'halflang-los', 'afro', 'afro-fade', 'twists', 'locs', 'cornrows', 'box-braids', 'lang-los', 'paardenstaart', 'knot'];

  function haarlijn(c, inham, y0) {
    const B = c.B; y0 = y0 || 0;
    return [[B - 0.5, 1], [B - 1.3, -5], [B - 2.5 - inham, -10.8], [B * 0.5, -14.4 - y0 + inham * 0.5], [0, -15.3 - y0], [-B * 0.5, -14.4 - y0 + inham * 0.5], [-B + 2.5 + inham, -10.8], [-B + 1.3, -5], [-B + 0.5, 1]];
  }
  function schedel(c, tk, top) {
    const B = c.B;
    return [[-B - 0.4 - tk * 0.4, 0], [-B - 0.6 - tk * 0.7, -10], [-B * 0.88 - tk, -20], [-B * 0.45 - tk * 0.5, -25.6 - tk * 0.85], [0, -26.6 - (top != null ? top : tk)],
      [B * 0.45 + tk * 0.5, -25.6 - tk * 0.85], [B * 0.88 + tk, -20], [B + 0.6 + tk * 0.7, -10], [B + 0.4 + tk * 0.4, 0]];
  }
  // Zijkant die naar de huid verloopt (fade, undercut, afro-fade): twee banden, de bovenste donkerder.
  function zijFade(c, tot) {
    const { B, sk, ht } = c;
    for (const [y1, kr, a] of [[tot, 0.3, 0.55], [-9, 0.5, 0.6], [-13, 0.7, 0.7]]) {
      const d = c.gl([[-B - 0.6, y1], [-B - 0.7, -14], [-B * 0.7, -21], [0, -24], [B * 0.7, -21], [B + 0.7, -14], [B + 0.6, y1], [B - 1.3, y1 + 0.5], [B - 2.6, -11], [0, -15.5], [-B + 2.6, -11], [-B + 1.3, y1 + 0.5]], true, 0.8);
      c.V.vlak('haar-voor', d, mix(sk.b, ht.b, kr), a);
    }
    if (c.grijs) for (const sg of [-1, 1]) c.V.vlak('haar-voor', c.el(sg * (B + 0.1), -5, 1.4, 4), c.grijs, 0.5);
  }

  function kapsel(c) {
    const { B, tex, kap, ht, sk, vol, V } = c;
    const hd = c.hoed ? c.hoed.haar : null;            // onder een hoed: rand, kort, puilt, valt, staart, knotLaag, weg, pony, voor
    if (hd === 'weg') return;
    if (hd === 'rand' || ((hd === 'kort' || hd === 'pony') && !['bob', 'halflang-los', 'lang-los'].includes(kap))) { onderHoedKort(c, hd); return; }
    const f = TEKEN[kap] || TEKEN['kort-klassiek'];
    f(c);
  }

  // Onder een pet, muts of hoed: alleen wat onder de rand uitkomt (slaap en bakkebaard), nooit stil kaal.
  function onderHoedKort(c, hd) {
    const { B, sk, ht } = c;
    const rand = hd === 'rand', kr = rand || ['fade', 'millimeter', 'kalend', 'cornrows', 'kort-natuurlijk', 'kaal'].includes(c.kap) ? 0.55 : 1;
    if (c.kap === 'kaal') return;
    for (const sg of [-1, 1]) {
      const d = c.gl([[sg * (B + 0.6), -15], [sg * (B - 2.4), -15], [sg * (B - 1.6 - (rand ? 0 : 0.4)), rand ? -9 : -10.5], [sg * (B - 1), -2], [sg * (B + 0.5), -1], [sg * (B + 1 + (rand ? 0 : 0.8)), -9]], true);
      if (kr < 1) V_(c).vlak('haar-voor', d, mix(sk.b, ht.b, 0.6), 0.9);
      else c.V.vorm('haar-voor', d, ht, { sx: 1.2, sy: 0.6, hx: 0.5, hy: 0.4, rw: sg > 0 ? 0.8 : 0, lod: c.lg, lw: 1, lijnD: c.gl([[sg * (B + 1.8), -9], [sg * (B + 0.5), -1]], false) });
    }
    if (hd === 'kort' && kr === 1) {
      // 2 eenheden pony of kuif onder de rand (advies 03 §3.7)
      const d = c.gl([[-B + 1, -13.6], [0, -14.4], [B - 1, -13.6], [B * 0.4, -11.2], [B * 0.1, -12.2], [-B * 0.3, -11.4], [-B * 0.6, -12.4]], true);
      c.V.vorm('haar-voor', d, c.ht, { sx: 1, sy: 0.6, hx: 0.5, hy: 0.4, rw: 0, lod: c.lg, lw: 0 });
    }
  }
  const V_ = (c) => c.V;

  const TEKEN = {
    kaal(c) {
      const { V, sk, B } = c;
      V.vlak('haar-voor', c.el(-5.4, -21.4, 5.4, 2.4), sk.gl, 0.4);
      V.vlak('haar-voor', c.el(-3.6, -22.8, 1.8, 0.8), '#ffffff', 0.3);
      if (c.mid) V.lijn('haar-voor', pad(c.H).M(-B + 1, -6).Q(-B + 0.6, -14, -B + 3, -18).d, sk.h, 1.1, 0.35);
      // kruinschaduw rechts (de schedel is rond)
      V.vlak('haar-voor', pad(c.H).M(B * 0.3, -25.6).Q(B + 0.6, -22, B + 0.4, -10).Q(B - 2.4, -18, B * 0.3, -25.6).Z().d, sk.s, 0.3);
    },
    millimeter(c) {
      kortGeschoren(c, schedel(c, 0.3), haarlijn(c, c.inham).reverse().reverse(), 0.66);
      if (c.grijs) for (const sg of [-1, 1]) c.V.vlak('haar-voor', c.el(sg * c.B, -5, 1.6, 4.4), c.grijs, 0.55);
    },
    kalend(c) {
      const { B, sk, ht, V } = c;
      // inhammen tot ver achter de slaap, dun plukje voor; zijkanten kort
      const lijn = [[B - 0.5, 1], [B - 1.2, -6], [B - 2.6, -12], [B * 0.62, -20.5], [B * 0.32, -20], [0, -17.8], [-B * 0.32, -20], [-B * 0.62, -20.5], [-B + 2.6, -12], [-B + 1.2, -6], [-B + 0.5, 1]];
      kortGeschoren(c, schedel(c, 0.4), lijn, 0.6);
      V.vlak('haar-voor', c.el(-4, -23, 5, 1.8), sk.gl, 0.38);
      if (c.mid) V.vlak('haar-voor', c.el(0, -19.4, 3, 1.6), mix(sk.b, ht.b, 0.45), 0.55);
    },
    fade(c) {
      const { B, tex, ht, sk } = c;
      zijFade(c, 0);
      const tk = tex === 'kroes' ? 3.6 : tex === 'krullend' ? 3.2 : 2.4;
      const buiten = [[-B + 0.6, -10.5], [-B - 0.2, -17], [-B * 0.8 - 0.4, -24 - tk * 0.4], [-B * 0.35, -26.6 - tk], [0, -26.9 - tk], [B * 0.35, -26.6 - tk], [B * 0.8 + 0.4, -24 - tk * 0.4], [B + 0.2, -17], [B - 0.6, -10.5]];
      const lineUp = tex === 'kroes';
      const lijn = lineUp ? [[B - 1.9, -10.8, 1], [B - 3.2, -15.2, 1], [B * 0.3, -16], [0, -16.1], [-B * 0.3, -16], [-B + 3.2, -15.2, 1], [-B + 1.9, -10.8, 1]]
        : [[B - 1.4, -11], [B - 3.4, -14.6], [0, -16.2], [-B + 3.4, -14.6], [-B + 1.4, -11]];
      const inn = GLANST(tex) ? strengen(c, [[[-B * 0.7, -27], [-B * 0.6, -23], [-B * 0.55, -19], [-B * 0.45, -16.4]], [[B * 0.1, -29], [B * 0.15, -24], [B * 0.25, -19.5], [B * 0.3, -16.6]], [[B * 0.75, -26], [B * 0.8, -22], [B * 0.75, -18.5], [B * 0.7, -15]]], 8, { glans: false }).concat(kruinLicht(c, -24, 0.7))
        : krullen(c, 0, -22.5, B - 2, 4.5, tex === 'kroes' ? 46 : 18, tex === 'kroes' ? 0.75 : 1.3, 2);
      massa(c, 'haar-voor', buiten, lijn, inn.concat(tintIn(c)), { strak: lineUp, schaal: 0.7 });
    },
    'kort-klassiek'(c) { kortBoven(c, 'klassiek'); },
    zijscheiding(c) { kortBoven(c, 'scheiding'); },
    undercut(c) { kortBoven(c, 'undercut'); },
    'krullen-kort'(c) {
      const { B, tex } = c;
      zijFade(c, -1);
      const tk = 4.4 * c.vol;
      const buiten = [[-B + 0.4, -9], [-B - 1.2, -16], [-B * 0.85 - 1.6, -23 - tk * 0.4], [-B * 0.4 - 1, -26 - tk], [0, -26.6 - tk], [B * 0.4 + 1, -26 - tk], [B * 0.85 + 1.6, -23 - tk * 0.4], [B + 1.2, -16], [B - 0.4, -9]];
      const lijn = [[B - 1.6, -10], [B - 3.2, -14.4], [B * 0.4, -15.2], [B * 0.1, -13.6], [-B * 0.2, -15], [-B * 0.5, -14.4], [-B + 3.2, -14.2], [-B + 1.6, -10]];
      massa(c, 'haar-voor', buiten, lijn, krullen(c, 0, -22, B + 0.5, 5.5, tex === 'kroes' ? 50 : 22, tex === 'kroes' ? 0.8 : 1.5, 3).concat(tintIn(c)), { schaal: 0.9 });
    },
    'kort-natuurlijk'(c) {
      const { B, sk } = c;
      const tk = 3.6;
      const buiten = [[-B - 0.6, -1], [-B - 1.4, -10], [-B * 0.9 - 1.6, -20], [-B * 0.45 - 1, -26 - tk * 0.85], [0, -26.8 - tk], [B * 0.45 + 1, -26 - tk * 0.85], [B * 0.9 + 1.6, -20], [B + 1.4, -10], [B + 0.6, -1]];
      const inn = krullen(c, 0, -17, B + 1, 9, c.hoog ? 95 : 60, 0.7, 4).concat(tintIn(c));
      // geschoren scheidingslijn links (huid)
      if (c.mid) inn.push(S(pad(c.H).M(-B * 0.55, -15).Q(-B * 0.5, -21, -B * 0.3, -27.6).d, mix(sk.b, sk.s, 0.4), 0.8, 0.9));
      massa(c, 'haar-voor', buiten, haarlijn(c, 0, 0.4), inn, { schaal: 0.55 });
    },
    afro(c) { afro(c, 1); },
    'afro-fade'(c) { zijFade(c, -2); afro(c, 0.62); },
    bob(c) { losHaar(c, 'bob'); },
    'halflang-los'(c) { losHaar(c, 'halflang'); },
    'lang-los'(c) { losHaar(c, 'lang'); },
    paardenstaart(c) { opgestoken(c, 'staart'); },
    knot(c) { opgestoken(c, 'knot'); },
    twists(c) { strengKapsel(c, 'twists'); },
    locs(c) { strengKapsel(c, 'locs'); },
    'box-braids'(c) { strengKapsel(c, 'box-braids'); },
    cornrows(c) { cornrows(c); },
  };

  // Kort haar met wat volume boven: klassiek (licht naar opzij gekamd), scheiding (zichtbare huidlijn links, haar naar
  // rechts over het voorhoofd) en undercut (lang boven naar achter en opzij, zijkant kort).
  function kortBoven(c, soort) {
    const { B, tex, ht, sk } = c;
    const uc = soort === 'undercut', sch = soort === 'scheiding';
    if (uc) zijFade(c, 0);
    const tk = (uc ? 4.2 : sch ? 3 : 2.5) * c.vol, part = sch ? -B * 0.42 : -4;
    const zij = uc ? -11 : -1;
    const buiten = [[-B - (uc ? -0.6 : 0.2), zij], [-B - (uc ? 0 : 0.9), uc ? -15 : -10], [-B * 0.88 - 1.4, -20], [-B * 0.5 - 1, -25.6 - tk * 0.9], [part, -27 - tk],
      [B * 0.3, -27.6 - tk], [B * 0.78 + 1.6, -24.4 - tk * 0.7], [B + (uc ? 1.8 : 1.3), -15.5], [B + (uc ? 0.4 : 0.7), uc ? -11 : -5], [B + 0.2, zij]];
    // haarlijn: bij scheiding valt een lok schuin over het voorhoofd naar rechts; bij undercut een kuif die naar rechts overhangt
    const lijn = sch ? [[B - 0.8, 0], [B - 1.4, -6], [B - 2, -11.6], [B * 0.55, -12.4], [B * 0.15, -13.2], [part + 2, -15.6], [part, -15.8], [-B * 0.7, -14], [-B + 2.4, -11], [-B + 1.4, -6], [-B + 0.6, -0.5]]
      : uc ? [[B - 0.6, -11.4], [B - 2.2, -14.4], [B * 0.45, -16], [0, -16.6], [-B * 0.45, -16], [-B + 2.2, -14.4], [-B + 0.6, -11.4]]
        : [[B - 0.8, 0], [B - 1.5, -6], [B - 2.6 - c.inham, -11.2], [B * 0.55, -13.6], [B * 0.2, -14.6], [-1, -15.6], [-B * 0.55, -14.8], [-B + 2.6 + c.inham, -11.2], [-B + 1.4, -6], [-B + 0.6, -0.5]];
    let inn;
    if (GLANST(tex)) {
      // gidsen: vanaf de scheiding over de kruin naar rechts en naar achter; links kort naar beneden
      const g = uc ? [[[-B + 1.4, -13.4], [-B * 0.8, -20], [-B * 0.45, -26], [-B * 0.1, -30]], [[-B * 0.3, -16.2], [-B * 0.25, -22], [-B * 0.1, -27], [B * 0.1, -30.4]], [[B * 0.3, -16.2], [B * 0.3, -22], [B * 0.25, -27], [B * 0.3, -30]], [[B - 1.4, -13.4], [B * 0.85, -20], [B * 0.65, -26], [B * 0.45, -29]]]
        : sch ? [[[part, -27], [B * 0.1, -25.6], [B * 0.55, -21], [B - 0.4, -13.4]], [[part + 0.8, -22], [B * 0.15, -19], [B * 0.5, -15.5], [B * 0.85, -12.6]], [[part + 1.4, -17], [0, -15.6], [B * 0.3, -13.8], [B * 0.6, -12.6]]]
        : [[[part, -27.4], [B * 0.2, -26.4], [B * 0.6, -22.4], [B, -15]], [[part, -22], [B * 0.15, -20.4], [B * 0.5, -17], [B * 0.8, -12.6]], [[part, -16], [B * 0.2, -15.2], [B * 0.45, -14], [B * 0.7, -12.6]]];
      const links = [[[part - 0.4, -27], [-B * 0.45, -25], [-B * 0.85, -19], [-B - 0.6, -10]], [[part - 0.4, -17], [-B * 0.4, -16.2], [-B * 0.75, -13], [-B + 1, -6]]];
      inn = strengen(c, g, c.hoog ? (uc ? 22 : 20) : (uc ? 14 : 13)).concat(uc ? [] : strengen(c, links, c.hoog ? 12 : 7, { glans: false }), kruinLicht(c, -23, uc ? 0.9 : 0.75));
    } else inn = krullen(c, B * 0.05, -21, B + 0.5, 6, tex === 'kroes' ? 44 : 20, tex === 'kroes' ? 0.75 : 1.3, 5);
    if (sch && c.mid) inn.push(S(pad(c.H).M(part, -27.6 - tk).Q(part + 0.3, -21, part + 0.4, -15.8).d, mix(sk.b, sk.s, 0.5), 0.9, 0.95));
    if (sch && c.mid) inn.push(F(c.el(B * 0.25, -14.2, B * 0.6, 1.8), ht.d, 0.35));     // schaduw onder de overvallende lok
    if (uc && c.mid) inn.push(F(pad(c.H).M(-B * 0.6, -24).Q(0, -29, B * 0.6, -24).Q(0, -26.6, -B * 0.6, -24).Z().d, ht.gl, 0.45));   // natte glans
    massa(c, 'haar-voor', buiten, lijn, inn.concat(tintIn(c)), { schaal: 0.75 });
  }

  // Afro: rond en verzorgd, hooguit 1,3× de hoofdbreedte, onregelmatige rand van krullen; geen band, geen helm.
  function afro(c, groot) {
    const { B, ht } = c;
    const tk = 2.6 + groot * 7.2 * (c.vol / 1.25), zij = 1 + groot * 4.6;
    const buiten = [[-B - zij * 0.25, -1], [-B - zij, -11], [-B * 0.92 - zij, -21 - tk * 0.3], [-B * 0.55 - zij * 0.6, -26 - tk * 0.8], [0, -26.6 - tk], [B * 0.55 + zij * 0.6, -26 - tk * 0.8],
      [B * 0.92 + zij, -21 - tk * 0.3], [B + zij, -11], [B + zij * 0.25, -1]];
    const inn = krullen(c, 0, -19 - tk * 0.3, B + zij - 1.5, 8 + tk * 0.55, c.hoog ? 130 : 80, 1.05, 6).concat(tintIn(c));
    // schaduw onderin en rechts (volume), licht linksboven
    inn.unshift(F(c.el(B * 0.6, -6, zij + 4, 10), ht.d, 0.38));
    massa(c, 'haar-voor', buiten, haarlijn(c, 0, 0.6), inn, { schaal: 1.6, vorm: { sx: 5, sy: 2.2 } });
    // edges: een paar babyhaartjes bij de slaap
    if (c.hoog && c.spec.lijf.figuur !== 'm') for (const sg of [-1, 1]) c.V.lijn('haar-voor', pad(c.H).M(sg * (B - 2.4), -11).Q(sg * (B - 4.2), -9.6, sg * (B - 3), -8.4).Q(sg * (B - 2), -8, sg * (B - 2.8), -7).d, ht.b, 0.5, 0.9);
  }

  // Los haar: bob (tot de kaak, punten naar binnen), halflang (tot de schouder), lang (tot de borst). Achterlaag achter het
  // hoofd, voorlaag met scheiding, lokken langs het gezicht en een onderkant van losse punten. Krullend en kroes breder onderaan.
  function losHaar(c, soort) {
    const { B, tex, ht, sk, V, vol } = c;
    const bob = soort === 'bob', lang = soort === 'lang';
    const k = tex === 'kroes' ? 2 : tex === 'krullend' ? 1 : 0;
    const tot = bob ? Math.max(17, (c.G.ny || 0) + 4) : lang ? 50 : 26;
    // bob: volume bovenop en bij de wangen, de punten krullen naar binnen (ronde 4: geen platte kap)
    const br = 3.8 * vol + k * 1.6 + (bob && !k ? 1.3 : 0);
    const onderBr = br + (k ? k * 2.6 + (lang ? 3 : 1.5) : bob ? -0.8 : -0.6);
    const glad0 = GLANST(tex);
    // donkere onderlaag: de achterlaag in een diepere tint, zodat de lokken ervoor loskomen
    const ondT = glad0 ? tonenHaar({ b: mix(ht.b, ht.d, 0.5) }) : ht;
    const part = bob ? -B * 0.36 : -1.2;
    const valt = c.hoed && c.hoed.haar === 'valt';
    /* achterlaag (achter hoofd en hals) */
    const achterB = [[0, -27.4 - br * 0.5], [B * 0.62 + br * 0.6, -24.8 - br * 0.4], [B + br, -13], [B + br * 1.04, 2], [B + onderBr, tot - 5]];
    const eind = punten(B + onderBr - 1, tot - 1, -B - onderBr + 1, tot - 1, bob ? 5 : 8, bob ? 1.4 : 3.4, c.zaad, tex);
    const achterL = [[-B - onderBr, tot - 5], [-B - br * 1.04, 2], [-B - br, -13], [-B * 0.62 - br * 0.6, -24.8 - br * 0.4], [0, -27.4 - br * 0.5]];
    const rTex = tex === 'steil' ? 'golvend' : tex, rSc = tex === 'steil' ? 0.5 : 1;     // steil: lichte lokrand, geen gladde helm
    const achter = rafel(achterB, rTex, c.zaad, 1.2 * rSc).concat(eind, rafel(achterL, rTex, c.zaad + 5, 1.2 * rSc));
    const ainn = [F(c.el(0, tot * 0.4, B + 2, tot * 0.5 + 6), ht.d, 0.55)];
    if (glad0 && c.mid) ainn.push(...lokken(c, [[[B * 0.5, -20], [B + br * 0.8, -8], [B + onderBr * 0.8, tot * 0.5], [B + onderBr * 0.6, tot]], [[-B * 0.5, -20], [-B - br * 0.8, -8], [-B - onderBr * 0.8, tot * 0.5], [-B - onderBr * 0.6, tot]]], c.hoog ? 8 : 5, { breed: 2.4, top: 0.3 }));
    if (k) ainn.push(...krullen(c, 0, tot * 0.55, B + onderBr - 2, tot * 0.45, c.hoog ? 60 : 30, k === 2 ? 0.8 : 1.4, 7));
    ainn.push(...tintIn(c, -26, tot));
    V.vorm('haar-achter', c.gl(achter, true, 0.85), ondT, { sx: 4, sy: 2, hx: 1, hy: 0.8, rw: 1.2, lod: c.lg, in: ainn, lijnD: c.gl(achter, false, 0.85) });
    if (valt && soort !== 'bob') { /* onder een hoed: de voorlaag blijft, de hoed dekt de bovenkant */ }
    /* voorlaag: bovenop met scheiding, lokken langs het gezicht tot (bijna) de onderkant */
    const vTot = bob ? tot - 0.5 : lang ? 30 : tot - 3;
    const vBr = br * 0.9;
    // bob glad: bol bij de wang en naar binnen bij de punten (geen A-lijn als een helm); anders zoals voorheen
    const bobG = bob && !k, uitR = bobG ? vBr * 0.72 : bob ? onderBr * 0.95 : vBr * 0.8 + k;
    const buitenR = [[part, -27.6 - br * 0.55], [B * 0.62 + vBr * 0.6, -24.6 - vBr * 0.4], [B + vBr * 0.85, -13], [B + vBr * (bobG ? 1.05 : 0.95), bobG ? 3 : 0], [B + uitR, vTot - 4]];
    const buitenL = [[-B - uitR - (bobG ? 0.5 : 0), vTot - 4], [-B - vBr * (bobG ? 1.05 : 0.95), bobG ? 2 : 0], [-B - vBr * 0.85, -13], [-B * 0.62 - vBr * 0.6, -24.6 - vBr * 0.4], [part, -27.6 - br * 0.55]];
    // binnenrand: over de slapen en langs de wangen; bij de bob een schuine pony naar rechts
    // binnenrand onderaan langs het gezicht (ronde 4): geen spleet tussen haar en wang waar het oor doorheen piept
    const om = c.G.om || { wang: B - 0.6, jx: B - 3 };
    const binnen = bob
      ? [[Math.max(om.jx + 1, B - 2.4), vTot], [om.wang + 0.2, 7], [B - 1.4, -2], [B - 2, -8.6], [B * 0.62, -11], [B * 0.2, -12.6], [part + 2.6, -14.8], [part, -15.6], [-B * 0.62, -13.6], [-B + 1.6, -7], [-om.wang - 0.2, 5], [-Math.max(om.jx + 1, B - 2.4) - 0.6, vTot]]
      : [[B - 0.2 + (k ? 1 : 0), vTot], [om.wang + 0.2, 8], [B - 1.6, -3], [B - 2.6, -10.4], [B * 0.5, -14], [part + 1.4, -16], [part - 1.4, -16], [-B * 0.5, -14.2], [-B + 2.6, -10.4], [-B + 1.6, -3], [-om.wang - 0.2, 8], [-B + 0.2 - (k ? 1 : 0), vTot]];
    const eindR = punten(B + uitR, vTot - 4, B + 0.4, vTot, bobG ? 2 : 3, bobG ? 0.8 : bob ? 1.6 : 2.8, c.zaad + 11, tex);
    const eindL = punten(-B - 0.4, vTot, -B - uitR - (bobG ? 0.5 : 0), vTot - 4, bobG ? 2 : 3, bobG ? 0.8 : bob ? 1.6 : 2.8, c.zaad + 13, tex);
    const bR = rafel(buitenR, rTex, c.zaad + 1, rSc), bL = rafel(buitenL, rTex, c.zaad + 2, rSc);
    // vorm: rechter buitenrand, rechter punten, binnenrand (zonder lijn), linker punten, linker buitenrand
    const d = c.gl(bR.concat(eindR.slice(1), binnen.slice(1, -1), eindL, bL.slice(1)), true, 0.85);
    let inn;
    const g = [[[part, -27.4], [B * 0.4, -24.6], [B + vBr * 0.4, -12], [B + vBr * 0.5, vTot - 4]], [[part + 1, -20], [B * 0.4, -17], [B - 0.4, -6], [B + 0.8, vTot - 2]],
      [[part + 1.6, -15.6], [B * 0.45, -13], [B - 1.2, -3], [B, vTot]]];
    const gL = [[[part, -27.4], [-B * 0.5, -24.6], [-B - vBr * 0.4, -12], [-B - vBr * 0.5, vTot - 4]], [[part - 1, -19], [-B * 0.5, -16], [-B + 0.6, -5], [-B - 0.6, vTot - 2]]];
    if (glad0) inn = c.mid ? lokken(c, g, c.hoog ? 11 : 7).concat(lokken(c, gL, c.hoog ? 8 : 5), kruinLicht(c, -24, 0.85).map((x) => Object.assign(x, { a: x.a * 0.6 })))
      : strengen(c, g, 12).concat(strengen(c, gL, 8), kruinLicht(c, -24, 0.85));
    else inn = krullen(c, 0, -20, B + br - 1, 7, c.hoog ? 60 : 34, k === 2 ? 0.8 : 1.4, 8)
      .concat(krullen(c, B + 1.5, vTot * 0.5 - 4, br, vTot * 0.5 + 4, c.hoog ? 22 : 12, k === 2 ? 0.8 : 1.4, 9), krullen(c, -B - 1.5, vTot * 0.5 - 4, br, vTot * 0.5 + 4, c.hoog ? 22 : 12, k === 2 ? 0.8 : 1.4, 10));
    if (c.mid) {
      // scheiding met diepte: een donkere kloof waar de lokken uit elkaar gaan, de huidlijn erin, licht op de randen ernaast
      const sch = [[part, -27.8 - br * 0.5], [part + 0.2, -24], [part + 0.4, -20], [part + 0.6, -16]];
      if (glad0) inn.push(F(taps(c, sch, 2.6, 0, 1, 4), ht.d, 0.75), S(c.gl(sch.map(([x, y]) => [x - 1.3, y]), false), ht.h, 0.6, 0.55), S(c.gl(sch.map(([x, y]) => [x + 1.2, y]), false), ht.h, 0.5, 0.35));
      inn.push(S(c.gl(sch, false), mix(sk.b, sk.s, 0.5), glad0 ? 0.6 : 0.8, glad0 ? 0.9 : 0.6));
    }
    // bob: de punten slaan naar binnen; de onderkant van de krul is donker met een lichte rand erboven (volume, beweging)
    if (bob && glad0 && c.mid) for (const sg of [-1, 1]) {
      const x0 = sg * (B + onderBr * 0.5), x1 = sg * (om.jx + 1.4);
      inn.push(F(c.gl([[x0 + sg * 2.2, vTot - 5], [lerp(x0, x1, 0.5), vTot - 2.4], [x1, vTot - 1.4], [x1, vTot + 0.6], [lerp(x0, x1, 0.5), vTot + 0.4], [x0 + sg * 2.6, vTot - 2]], true), ht.d, 0.5),
        S(c.gl([[x0 + sg * 2.4, vTot - 6], [lerp(x0, x1, 0.5), vTot - 3.6], [x1 + sg * 0.6, vTot - 2.6]], false), ht.h, 0.9, 0.45));
    }
    // schaduw van het haar langs de wangen (binnenkant van de lokken is donker)
    inn.unshift(F(c.gl(binnen.map(([x, y]) => [x + Math.sign(x) * 1.8, y]).slice(1, -1), false) + 'Z', ht.s, 0.22));
    inn.push(...tintIn(c, -26, vTot));
    const vLijn = c.gl(bR.concat(eindR.slice(1)), false, 0.85) + c.gl(eindL.concat(bL.slice(1)), false, 0.85);
    inn.push(randLicht(c, vLijn, ht.r, 1.4));
    V.vorm('haar-voor', d, ht, { sx: 3.6, sy: 1.6, hx: 1.3, hy: 1, rw: 0, lod: c.lg, in: inn.filter(Boolean), lijnD: vLijn });
    overgang(c, binnen.slice(3, -3));
    if (glad0 && c.mid) {
      // losse plukjes aan de rand en een lokje dat over het voorhoofd valt (geen kap met strepen)
      const pl = [[B * 0.3, -27.4 - br * 0.5, 1.6, -1.4], [-B * 0.4, -27 - br * 0.5, -1.2, -1.6], [B + vBr * 0.9, -6, 1.8, 0.6], [-B - vBr * 0.9, 2, -1.7, 1], [B + vBr * 0.7, vTot - 6, 1.4, 1.6]];
      if (c.hoog) pl.push([B * 0.7 + vBr * 0.5, -22, 1.6, -1], [-B - vBr * 0.8, -14, -1.6, -0.4], [-B - vBr * 0.6, vTot - 8, -1.2, 1.8]);
      plukjes(c, 'haar-voor', pl, mix(ht.b, ht.h, 0.3));
      if (!bob) c.V.lijn('haar-voor', pad(c.H).M(part + 2.4, -16.4).Q(part + 5.4, -13.6, part + 6.6, -10.4).d + (c.hoog ? pad(c.H).M(part + 3.2, -16.2).Q(part + 6.4, -13.8, part + 8.2, -11.6).d : ''), ht.s, 0.5, 0.75, null, c.hoog ? { px: 1 } : null);
    }
  }

  // Paardenstaart en knot: haar strak naar achter (strengen naar het punt van de staart), staart of knot zichtbaar.
  function opgestoken(c, soort) {
    const { B, tex, ht, V, vol } = c;
    const k = tex === 'kroes' ? 2 : tex === 'krullend' ? 1 : 0;
    const laagKnot = c.hoed && c.hoed.haar === 'knotLaag';
    const doel = soort === 'knot' && !laagKnot ? [1, -30] : [B * 0.3, -24];
    const g = [];
    for (const x of [-B + 0.4, -B * 0.55, -1, B * 0.5, B - 0.4]) g.push([[x, x < 0 ? -10.6 + Math.abs(x) * 0.2 : -10.6 + x * 0.2], [x * 0.85, -18], [x * 0.5 + doel[0] * 0.3, -24], [doel[0] + x * 0.12, doel[1]]]);
    const inn = (GLANST(tex) ? strengen(c, g, c.hoog ? 18 : 12).concat(kruinLicht(c, -22, 0.7)) : krullen(c, 0, -20, B, 6, c.hoog ? 50 : 26, k === 2 ? 0.7 : 1.2, 12)).concat(tintIn(c));
    massa(c, 'haar-voor', schedel(c, 1.1 * vol), haarlijn(c, 0, -0.2), inn, { schaal: 0.5, vorm: { sx: 3.2 } });
    if (soort === 'knot') {
      const r = (laagKnot ? 4.8 : 6.2) * vol, kx = laagKnot ? B * 0.75 : 1.2, ky = laagKnot ? 6 : -27.6 - 1.1 * vol - r * 0.55;
      const pts = []; for (let i = 0; i < 16; i++) { const a = Math.PI * 2 * i / 16; pts.push([kx + Math.cos(a) * r, ky + Math.sin(a) * r * 0.82]); }
      const rnd = rafel(pts.concat([pts[0]]), tex, c.zaad + 3, 0.8).slice(0, -1);
      // gewikkelde strengen om de knot
      const kinn = [];
      if (c.mid && GLANST(tex)) kinn.push(S(pad(c.H).M(kx - r * 0.8, ky + r * 0.2).Q(kx - r * 0.2, ky - r * 0.9, kx + r * 0.7, ky - r * 0.3).M(kx - r * 0.6, ky + r * 0.55).Q(kx + r * 0.1, ky - r * 0.2, kx + r * 0.85, ky + r * 0.2).d, ht.s, 0.7, 0.7),
        S(pad(c.H).M(kx - r * 0.55, ky - r * 0.35).Q(kx - r * 0.1, ky - r * 0.75, kx + r * 0.35, ky - r * 0.6).d, ht.gl, 1, 0.6));
      else kinn.push(...krullen(c, kx, ky, r * 0.8, r * 0.65, c.hoog ? 18 : 10, k === 2 ? 0.7 : 1.1, 14));
      kinn.push(F(c.el(kx + r * 0.3, ky + r * 0.45, r * 0.8, r * 0.4), ht.d, 0.4));
      V.vorm(laagKnot ? 'haar-achter' : 'haar-voor', c.gl(rnd, true, 0.85), ht, { sx: 2.4, sy: 1.4, hx: 1, hy: 0.8, rw: 1, lod: c.lg, in: kinn });
      return;
    }
    // staart: hoog achter op de kruin, het pluimpje steekt boven het hoofd uit en de staart valt rechts achter de schouder
    const dik = (k ? 4.6 + k * 1.6 : 3.4) * (c.hoed && c.hoed.haar === 'staart' ? 0.9 : 1);
    const ruggen = [[B * 0.55, -24], [B + 1.6, -22], [B + 4.2, -14], [B + 5.4, -2], [B + 4.8, 10], [B + 3, 22]];
    const R = rafel(ruggen.map(([x, y], i) => [x + dik * (i / 6), y]), tex, c.zaad + 21, 0.9);
    const Lk = ruggen.slice().reverse().map(([x, y], i, a) => [x - dik * ((a.length - 1 - i) / 6) * 0.9 - 1.6, y + 1.2]);
    const tip = punten(R[R.length - 1][0], R[R.length - 1][1], Lk[0][0], Lk[0][1], 3, 3, c.zaad, tex);
    const vorm = R.concat(tip.slice(1, -1), Lk);
    const sinn = [F(c.el(B + 4, 6, 3, 14), ht.d, 0.45)];
    if (c.mid) sinn.push(GLANST(tex) ? S(c.gl([[B * 0.8, -28], [B + 3, -22], [B + 4.6, -8], [B + 4, 8]], false), ht.h, 1.1, 0.5) : krullen(c, B + 4, -4, 4, 16, 16, 1.1, 15)[1]);
    V.vorm('haar-achter', c.gl(vorm, true, 0.85), ht, { sx: 2.4, sy: 1.4, hx: 1, hy: 0.8, rw: 1.2, lod: c.lg, in: sinn.filter(Boolean) });
    // elastiekje
    if (c.mid) V.lijn('haar-voor', pad(c.H).M(B * 0.62, -25.4).Q(B * 0.8, -26.4, B * 0.98, -24.6).d, mix(ht.d, '#000000', 0.3), 1.4, 0.9);
  }

  // Twists, locs en box braids: losse strengen met een eigen vorm; op de kruin wortels met scheidingen (huid).
  function strengKapsel(c, soort) {
    const { B, ht, sk, V } = c;
    const vlecht = soort === 'box-braids';
    const dik = soort === 'locs' ? 2.7 : soort === 'twists' ? 2.3 : 1.7;
    const tot = soort === 'locs' ? 50 : vlecht ? 62 : 20;
    const kort = c.hoed && c.hoed.haar === 'valt';
    // kruin: wortels in vakjes, scheidingen in huidkleur
    const inn = [F(c.el(-B * 0.3, -22, B * 0.6, 3.2), ht.h, 0.22)];
    if (c.mid) {
      let sch = '', wor = '';
      for (let i = -3; i <= 3; i++) { const x0 = i * (B - 2) / 3.2; sch += pad(c.H).M(x0, -15.4 + Math.pow(i / 3, 2) * 3.6).Q(x0 * 0.92, -21.5, x0 * 0.45, -27.6).d; }
      for (let i = 0; i < 12; i++) { const x = (ruis(i, c.zaad) * 2 - 1) * (B - 3), y = -25 + ruis(i + 9, c.zaad) * 7; wor += ellips(x, y, dik * 0.3, dik * 0.5, c.H); }
      inn.push(S(sch, mix(sk.s, ht.b, 0.4), 0.5, 0.55), F(wor, ht.s, 0.35));
    }
    inn.push(...tintIn(c));
    massa(c, 'haar-voor', schedel(c, 1.8), haarlijn(c, 0, 0.4), inn, { schaal: 0.45 });
    // strengen: achter het lijf (de massa), een paar voor de schouders, en bij twists een rij om het gezicht
    const achterS = [], voorS = [];
    const nA = Math.round((vlecht ? 24 : soort === 'locs' ? 16 : 18) * (c.laag ? 0.4 : c.hoog ? 1.2 : 1));
    for (let i = 0; i < nA; i++) {
      const t = i / (nA - 1), a = Math.PI * (1.06 - t * 1.12);
      const rx = Math.cos(a) * (B + 1.4), ry = -9 - Math.sin(a) * 13;
      const sg = rx < 0 ? -1 : 1, lengte = (kort ? tot * 0.8 : tot) - ruis(i, c.zaad) * (soort === 'twists' ? 4 : 10);
      const uitw = soort === 'twists' ? 3.2 + ruis(i + 3, c.zaad) * 2.6 : 4 + ruis(i + 3, c.zaad) * 6 + (vlecht ? 3 : 0);
      achterS.push({ p: [[rx, ry], [rx + sg * 2.6, ry + lengte * 0.3], [rx + sg * uitw, ry + lengte]], w: dik * (0.8 + ruis(i + 77, c.zaad) * 0.45) });
    }
    const nV = c.laag ? 2 : soort === 'twists' ? 5 : vlecht ? 4 : 3;
    for (const sg of [-1, 1]) for (let i = 0; i < nV; i++) {
      const rx = sg * (B - 3.6 + i * 1.3), ry = -15 + i * 1.5, lengte = soort === 'twists' ? tot + 4 - i * 2 : tot * (0.8 - i * 0.06);
      voorS.push({ p: [[rx, ry], [sg * (B + 1.6 + i * 1.4), ry + 12], [sg * (B + 2.6 + i * (soort === 'twists' ? 1.6 : 2.6)), ry + lengte]], w: dik * (0.85 + ruis(i + sg * 5 + 40, c.zaad) * 0.35) });
    }
    const groep = (laag, lijst0) => {
      let lijst = lijst0;
      // per dikte één pad: omtrek, basis, licht en het patroon (vlecht als schuine streepjes, twist als S, loc als segmenten)
      if (c.laag) { const gem = lijst.reduce((t, x) => t + x.w, 0) / lijst.length; lijst = lijst.map((x) => ({ p: x.p, w: gem })); }   // klein: één dikte
      const dikten = [...new Set(lijst.map((s) => Math.round(s.w * 2) / 2))];
      for (const w of dikten) {
        const d = lijst.filter((s) => Math.round(s.w * 2) / 2 === w).map((s) => c.gl(s.p, false)).join('');
        V.lijn(laag, d, ht.l, w + 1, 1, null, { cap: 'round' });
        V.lijn(laag, d, ht.b, w, 1, null, { cap: 'round' });
        if (c.mid) {
          V.lijn(laag, verschuif(d, -w * 0.22, 0), ht.h, w * 0.3, soort === 'locs' ? 0.5 : 0.65, null, { cap: 'round' });
          V.lijn(laag, verschuif(d, -w * 0.25, 0), ht.gl, w * 0.12, 0.6, null, { dash: [2.2, 5] });
          V.lijn(laag, d, vlecht ? ht.d : ht.s, w * 0.92, 0.6, null, { dash: vlecht ? [0.6, 0.9] : soort === 'twists' ? [0.9, 0.8] : [1.6, 1.4] });
        }
      }
      // groot (ronde 4): losse haartjes langs de strengen, glans per streng in het bovenste stuk, en bij vlechten een dun staartje
      if (c.hoog) {
        let fr = '', gl2 = '', st = '';
        lijst.forEach((sx, i) => {
          const p = sx.p, r1 = ruis(i + 300, c.zaad), r2 = ruis(i + 340, c.zaad), op = monsterOp(p);
          const a0 = op(0.15 + r1 * 0.3), a1 = op(0.3 + r1 * 0.3), a2 = op(0.45 + r1 * 0.3), sg = i % 2 ? 1 : -1;
          fr += pad(c.H).M(a0[0] + sg * sx.w * 0.4, a0[1]).Q(a1[0] + sg * sx.w * 0.9, a1[1], a2[0] + sg * sx.w * (0.5 + r2), a2[1] + 1).d;
          gl2 += c.gl(deel(p, 0.08 + r2 * 0.1, 0.22 + r2 * 0.12).map(([x, y]) => [x - sx.w * 0.22, y]), false);
          if (vlecht) { const e = op(1), e0 = op(0.96); st += pad(c.H).M(e[0], e[1]).Q(e[0] + (e[0] - e0[0]) * 0.8 + sg * 0.4, e[1] + 1.4, e[0] + sg * 0.6, e[1] + 2.6).d; }
        });
        V.lijn(laag, fr, ht.h, 0.3, 0.4, null, { px: 0.7 });
        V.lijn(laag, gl2, ht.gl, 0.3, soort === 'locs' ? 0.45 : 0.6, null, { px: 1.3 });
        if (st) V.lijn(laag, st, ht.b, 0.4, 0.9, null, { px: 1.2 });
      }
    };
    // donkere massa achter de strengen, zodat er geen gaten in het haar vallen
    V.vlak('haar-achter', c.gl([[-B - 3, -8], [-B - 6, tot * 0.45], [-B - 4.4, (kort ? tot * 0.8 : tot) - 9], [B + 4.4, (kort ? tot * 0.8 : tot) - 9], [B + 6, tot * 0.45], [B + 3, -8], [0, -20]], true), ht.d, 1);
    groep('haar-achter', achterS);
    groep('haar-voor', voorS);
  }

  // Cornrows (ronde 4): acht rijen recht naar achter. Elke rij begint spits aan de haarlijn en wordt naar de kruin breder
  // (een vlecht pakt steeds meer haar op), met een visgraat van schuine schakels, licht links op elke schakel en babyhaartjes
  // aan de haarlijn. Scheidingen zijn huid.
  function cornrows(c) {
    const { B, ht, sk, V } = c;
    const rijen = 8;
    V.vlak('haar-voor', c.gl(schedel(c, 0.6).concat(haarlijn(c, 0, 0.4)), true, 0.85), mix(sk.b, sk.s, 0.25), 0.9);
    const w = (B * 2 - 4) / rijen * 0.66;
    const kr = [];
    for (let i = 0; i < rijen; i++) {
      const u = (i / (rijen - 1)) * 2 - 1, x0 = u * (B - 1.8), y0 = -15.4 - (1 - u * u) * 0.2 + Math.pow(Math.abs(u), 2) * 4.4;
      kr.push([[x0, y0 + 0.4], [x0 * 0.97, -18.4], [x0 * 0.9, -21.6], [x0 * 0.72, -25.2], [x0 * 0.46, -28.4]]);
    }
    // spits begin: taps() met `stomp` is spits aan het eind; draai de kromme om zodat de punt aan de haarlijn ligt
    // breedte: aan de haarlijn een derde, na een kwart van de rij vol, bij de kruin iets smaller en rond
    const prof = (u) => u < 0.75 ? 0.8 + 0.2 * Math.min(1, (0.75 - u) * 3) : 0.34 + 1.84 * (1 - u);
    let lijf = ''; for (const k of kr) lijf += taps(c, k.slice().reverse(), w, 0, 1, c.laag ? 3 : 7, (u) => Math.min(1, prof(u)));
    const inn = [];
    if (c.mid) {
      let sch = '', lic = '';
      const nS = c.hoog ? 9 : 6;
      kr.forEach((k, ri) => {
        const op = monsterOp(k);
        for (let j = 0; j < nS; j++) {
          const t = (j + 0.6) / nS, p = op(t), q = op(Math.min(1, t + 0.04)), ww = w * 0.5 * Math.min(1, 0.25 + t * 1.3);
          let tx = q[0] - p[0], ty = q[1] - p[1]; const ln = Math.hypot(tx, ty) || 1; tx /= ln; ty /= ln;
          const nx = -ty, ny = tx, zz = j % 2 ? 1 : -1;
          // schakel: schuin streepje van de rand naar het midden (visgraat)
          sch += pad(c.H).M(p[0] + nx * ww * zz, p[1] + ny * ww * zz).L(p[0] + tx * ww * 0.9, p[1] + ty * ww * 0.9).d;
          if (zz < 0) lic += pad(c.H).M(p[0] + nx * ww * 0.5 * zz - tx * 0.3, p[1] + ny * ww * 0.5 * zz - ty * 0.3).L(p[0] + tx * ww * 0.5, p[1] + ty * ww * 0.5).d;
        }
      });
      inn.push(S(sch, ht.d, c.hoog ? 0.35 : 0.45, 0.85), S(lic, ht.h, c.hoog ? 0.4 : 0.5, 0.55));
      if (c.hoog) inn.push(S(lic, ht.gl, 0.2, 0.5, { px: 0.8 }));
    }
    V.vorm('haar-voor', lijf, ht, { sx: 0.5, sy: 0.4, hx: 0.25, hy: 0.15, rw: 0, lod: c.lg, lw: c.laag ? 1 : 0.9, in: inn, gl: false });
    // babyhaartjes: kleine boogjes langs de haarlijn
    if (c.hoog) {
      let bh = '';
      for (let i = 0; i < 14; i++) { const u = (i / 13) * 2 - 1; if (Math.abs(u) < 0.55) continue; const x = u * (B - 2.2), y = -15.1 + Math.pow(Math.abs(u), 2) * 4.4 + 0.2, sg = Math.sign(u); bh += pad(c.H).M(x, y - 0.6).Q(x + sg * 0.9, y + 0.1, x + sg * 0.3, y + 0.9).d; }
      V.lijn('haar-voor', bh, ht.b, 0.3, 0.55, null, { px: 0.8 });
    }
    overgang(c, haarlijn(c, 0, 0.4));
  }

  /* ================================================================ baard ==== */
  // Twaalf baarden; textuur volgt het haar (kroes en krullend: schulprand en korrel), de mond ligt altijd boven de baard.
  function baard(c) {
    const t = c.spec.haar.baard; if (t === 'geen') return;
    const { G, H, sk, V } = c, bk = tonenHaar(c.spec.haar.baardKleur), B = G.B, om = G.om, mx = G.mx, my = G.my, mw = G.mw;
    const tex = c.tex === 'steil' || c.tex === 'golvend' ? 'golvend' : c.tex;
    const donker = sk.L < 45 && L._hulp.L_van(bk.b) < 0.3;
    const glansK = donker ? bk.gl : bk.h;
    const stoppelVlak = () => pad(H).M(-B + 0.6, 0).Q(-om.jx - 0.6, om.jy + 2, -om.kinW, G.kinY - 1.2).Q(mx, G.kinY + 1.4, om.kinW, G.kinY - 1.2).Q(om.jx + 0.6, om.jy + 2, B - 0.6, 0)
      .Q(B - 3.4, G.ny + 1, mx + mw + 3.6, my - 3.4).Q(mx, my - 5.2, mx - mw - 3.6, my - 3.4).Q(-B + 3.4, G.ny + 1, -B + 0.6, 0).Z().d;
    if (t === 'stoppels-licht' || t === 'stoppels-zwaar') {
      const zw = t === 'stoppels-zwaar';
      V.vlak('baard', stoppelVlak(), mix(sk.s, bk.b, 0.55), zw ? 0.34 : 0.18);
      if (c.mid) {
        let dd = ''; const n = zw ? 170 : 100;
        for (let i = 0; i < n; i++) {
          const u = ruis(i, 11) * 2 - 1, v = ruis(i, 23);
          const x = u * (B - 1.5) * (1 - v * 0.42), y = lerp(G.ny - 1, G.kinY - 0.6, v);
          if (Math.abs(x - mx) < mw + 0.6 && y > my - 2.2 && y < my + 2.8) continue;
          if (y < G.ny + 1 && Math.abs(x - mx) < mw + 0.5 && y < my - 4.6) continue;
          if (Math.abs(x) > B - 0.8 - Math.max(0, (y - om.jy) * 0.9)) continue;
          dd += ellips(x, y, 0.24, 0.24, H);
        }
        V.vlak('baard', dd, mix(bk.b, '#000000', 0.2), zw ? 0.7 : 0.5);
      }
      if (zw) V.lijn('baard', pad(H).M(-om.jx + 0.4, om.jy).Q(-om.kinW, G.kinY - 0.8, mx, G.kinY - 0.6).Q(om.kinW, G.kinY - 0.8, om.jx - 0.4, om.jy).d, bk.b, 1.6, 0.3);
      return;
    }
    // snor: volle snor tot de mondhoeken, ligt over de bovenlip (laag 'snor', boven de mond)
    const snor = (dun, inBaard) => {
      const h0 = dun ? 1.1 : 3.4, w = mw + (dun ? 0.4 : 1.4);
      const bov = [[mx - w, my + (dun ? 0.2 : 1.4)], [mx - w * 0.75, my - h0 * 0.55], [mx - 1.4, my - h0 - 0.2], [mx, my - h0 + 0.3], [mx + 1.4, my - h0 - 0.2], [mx + w * 0.75, my - h0 * 0.55], [mx + w, my + (dun ? 0.2 : 1.4)]];
      const ond = [[mx + w * 0.55, my - 0.3], [mx, my - 0.6], [mx - w * 0.55, my - 0.3]];
      const rand = dun ? bov : rafel(bov, tex, 31, 0.32);
      const sinn = [];
      if (c.mid && !dun) {
        let s = ''; for (let i = 0; i < 8; i++) { const x = mx - w + 0.8 + i * (w * 2 - 1.6) / 7, sg = x < mx ? -1 : 1; s += pad(H).M(x - sg * 0.3, my - h0 + 0.4).Q(x + sg * 0.4, my - h0 * 0.4, x + sg * 0.9, my - 0.4).d; }
        sinn.push(S(s, bk.d, 0.5, 0.6), S(pad(H).M(mx - w * 0.75, my - h0 * 0.6).Q(mx - w * 0.4, my - h0 - 0.2, mx - 1, my - h0 * 0.75).d, glansK, 0.7, 0.5));
      }
      // in een baard: geen omtrek, de snor loopt bij de mondhoeken over in de baard
      if (inBaard) for (const sg of [-1, 1]) V.vlak('snor', c.gl([[mx + sg * (w - 1.4), my - h0 * 0.4], [mx + sg * (w + 0.6), my + 0.6], [mx + sg * (mw + 2), my + 3.4], [mx + sg * (mw + 0.4), my + 1.6]], true), bk.b, 0.95);
      V.vorm('snor', c.gl(rand.concat(ond), true, 0.8), bk, { sx: 1, sy: 0.9, hx: 0.6, hy: 0.4, rw: 0.6, lod: c.lg, lw: inBaard ? 0 : dun ? 0.6 : 1, lijnD: inBaard ? c.gl(rand.slice(1, -1), false, 0.8) : undefined, in: sinn });
    };
    const bopt = { sx: 2, sy: 1.6, hx: 0.9, hy: 0.6, rw: donker ? 1.4 : 0.9, lod: c.lg };
    const textuur = (cx, cy, rx, ry, n) => {
      if (c.laag) return [F(ellips(...H(cx - rx * 0.3, cy - ry * 0.3), rx * 0.5, ry * 0.4), glansK, 0.25)];
      if (tex === 'kroes' || tex === 'krullend') {
        let a = '', b = '';
        for (let i = 0; i < n; i++) { const x = cx + (ruis(i, 41) * 2 - 1) * rx, y = cy + (ruis(i, 43) * 2 - 1) * ry, r = 0.6 + ruis(i, 47) * 0.4; a += pad(H).M(x - r, y).Q(x, y + r * 1.3, x + r, y).d; if (i % 2) b += pad(H).M(x - r, y - 0.2).Q(x, y - r * 1.2, x + r, y - 0.3).d; }
        return [S(a, bk.d, 0.55, 0.7), S(b, glansK, 0.5, 0.55)];
      }
      let a = '', b = '';
      for (let i = 0; i < n; i++) { const x = cx + (ruis(i, 41) * 2 - 1) * rx, y = cy + (ruis(i, 43) * 2 - 1) * ry, sg = x < mx ? -1 : 1; a += pad(H).M(x, y - 1.6).Q(x + sg * 0.5, y, x + sg * 0.2, y + 1.8).d; if (i % 3 === 0) b += pad(H).M(x - 0.5, y - 1.2).Q(x - 0.2, y, x - 0.4, y + 1.2).d; }
      return [S(a, bk.d, 0.5, 0.6), S(b, glansK, 0.6, 0.5)];
    };
    if (t === 'snor' || t === 'potloodsnor') { snor(t === 'potloodsnor'); return; }
    if (t === 'hoefijzer') {
      snor(false);
      for (const sg of [-1, 1]) {
        const x0 = mx + sg * (mw + 1.2), x1 = x0 + sg * 1.6;
        V.vorm('baard', c.gl([[x0, my - 1], [x1, my - 1.4], [x1 + sg * 0.1, G.kinY - 1.4], [x0 + sg * 0.6, G.kinY - 0.2], [x0 - sg * 0.2, my + 2]], true), bk, Object.assign({ in: textuur(x0 + sg, my + 3.5, 1, 3, 5) }, bopt, { lw: 0.8 }));
      }
      return;
    }
    if (t === 'kinbaardje') {
      V.vorm('baard', c.gl([[mx - 1.5, my + 2.6 + G.lip * 2.2], [mx + 1.5, my + 2.6 + G.lip * 2.2], [mx + 1, my + 6 + G.lip], [mx, my + 6.6 + G.lip], [mx - 1, my + 6 + G.lip]], true), bk, Object.assign({ in: textuur(mx, my + 5, 1, 1.4, 4) }, bopt));
      return;
    }
    if (t === 'sik') {
      snor(false);
      const y0 = my + 2.2 + G.lip * 2;
      const d = c.gl(rafel([[mx - mw - 1.2, my - 0.2], [mx - mw - 1.4, my + 3], [mx - mw * 0.8, G.kinY + 0.6], [mx, G.kinY + 2.2], [mx + mw * 0.8, G.kinY + 0.6], [mx + mw + 1.4, my + 3], [mx + mw + 1.2, my - 0.2]], tex, 37, 0.4)
        .concat([[mx + mw - 0.2, my + 1.4], [mx + 2.4, y0], [mx, y0 + 0.4], [mx - 2.4, y0], [mx - mw + 0.2, my + 1.4]]), true, 0.85);
      V.vorm('baard', d, bk, Object.assign({ in: textuur(mx, G.kinY - 2.4, mw * 0.8, 2.4, 14) }, bopt));
      return;
    }
    // kaakbaard, kortebaard, volle baard, lange baard (ronde 4): geen kader. De baard volgt de kaak en loopt aan wang en hals
    // uit: twee zachte randlagen onder de kern, haartjes over de onderrand, haarrichting (naar de kin toe en omlaag), dichtheid
    // (wang dun, kin vol en donker) en snor en baard als één geheel. Kort haar (kort, kaak) is een halfdoorzichtige laag met
    // echte stoppels en vlakken (licht links, schaduw rechts en onder de kin), geen masker in huidskleur.
    const kaak = t === 'kaakbaard', kort = kaak || t === 'kortebaard', lange = t === 'lange-baard';
    const vol = lange ? 6 : t === 'volle-baard' ? 4 : t === 'kortebaard' ? 1.8 : 1.1;
    const onder = lange ? G.kinY + 16 : G.kinY + vol;
    const buitenE = (e) => {
      const p = [[-B + 0.3 - e * 0.2, (kaak ? 2.5 : -2) - e], [-om.wang - 0.3 - e * 0.3, 7], [-om.jx - 0.8 - vol * 0.35 - e * 0.5, om.jy + 1.4 + e * 0.4], [-om.kinW - 1.2 - vol * 0.3 - e * 0.4, G.kinY - 1 + vol * 0.6 + e * 0.7], [mx, onder + e * 0.8],
        [om.kinW + 1.2 + vol * 0.3 + e * 0.4, G.kinY - 1 + vol * 0.6 + e * 0.7], [om.jx + 0.8 + vol * 0.35 + e * 0.5, om.jy + 1.4 + e * 0.4], [om.wang + 0.3 + e * 0.3, 7], [B - 0.3 + e * 0.2, (kaak ? 2.5 : -2) - e]];
      if (lange) { p[3] = [-om.kinW - 4 - e * 0.4, G.kinY + 6 + e * 0.6]; p[5] = [om.kinW + 4 + e * 0.4, G.kinY + 6 + e * 0.6]; }
      return p;
    };
    // binnenrand; e > 0 schuift de wangrand omhoog en naar buiten (de zachte uitloop), de mond blijft vrij
    const binnenE = (e) => kaak
      ? [[B - 1.6, 4 - e], [om.jx - 1.7 - e * 0.3, om.jy + 0.4 - e * 1.1], [om.kinW - 1, G.kinY - 3.4 - e], [mx, G.kinY - 2.4 - e], [-om.kinW + 1, G.kinY - 3.4 - e], [-om.jx + 1.7 + e * 0.3, om.jy + 0.4 - e * 1.1], [-B + 1.6, 4 - e]]
      : [[B - 2 + e * 0.3, -1 - e], [B - 2.2 - e * 0.2, 5.5 - e * 1.2], [B - 4.4 - e * 0.4, G.ny + 3 - e * 1.2], [mx + mw + 2.2, my - 0.6], [mx + mw + 0.6, my + 2.4], [mx + 2.4, my + 2.6 + G.lip * 2.4], [mx, my + 3.2 + G.lip * 2.4],
        [mx - 2.4, my + 2.6 + G.lip * 2.4], [mx - mw - 0.6, my + 2.4], [mx - mw - 2.2, my - 0.6], [-B + 4.4 + e * 0.4, G.ny + 3 - e * 1.2], [-B + 2.2 + e * 0.2, 5.5 - e * 1.2], [-B + 2 - e * 0.3, -1 - e]];
    const vormE = (e, ruw) => { const bu = buitenE(e); return c.gl((ruw && tex !== 'golvend' ? rafel(bu, tex, 5, 0.5) : bu).concat(binnenE(e)), true, 0.9); };
    const laag0 = lange ? 'baard-voor' : 'baard';
    const wangK = mix(bk.b, sk.s, 0.35);
    // zachte uitloop: twee lagen onder de kern (op lod laag één)
    // (korte baard: de uitloop ligt in het knippad van het gezicht, zie onder; anders een waas buiten de kaak)
    if (!kort) { if (!c.laag) V.vlak(laag0, vormE(1.8), wangK, 0.22); V.vlak(laag0, vormE(0.8), wangK, 0.32); }
    const inn = [];
    // dichtheid en vlakken: licht op de linkerwang, schaduw rechts, donker onder kin en kaak
    inn.push(F(ellips(...H(mx + 3, onder - 2), om.jx * 0.8, 3.6), bk.d, kort ? 0.5 : 0.45));
    inn.push(F(pad(H).M(B - 1, 0).Q(om.jx + 1, om.jy, om.kinW + 2, onder).L(mx + 2, onder + 1).Q(om.kinW, G.kinY - 4, B - 4, G.ny + 2).Z().d, bk.d, kort ? 0.35 : 0.3));
    if (c.mid) inn.push(F(ellips(...H(-om.wang + 2.6, G.ny + 4), 2.6, 4.4), glansK, kort ? 0.22 : 0.18));
    // haarrichting: op de wangen schuin naar de kin, op de kin recht omlaag, onder de mond naar buiten
    if (!c.laag) {
      const n = (c.hoog ? 70 : 34) * (lange ? 1.4 : 1);
      let dk = '', lc = '';
      const kroes = tex === 'kroes' || tex === 'krullend';
      for (let i = 0; i < n; i++) {
        const u = ruis(i, 71) * 2 - 1, v = ruis(i, 73);
        const yB = lerp(kaak ? om.jy - 3 : G.ny + 1, onder - 0.6, v), wB = lerp(B - 2, om.kinW + vol * 0.3, Math.pow(Math.max(0, (yB - om.jy) / Math.max(1, onder - om.jy)), 0.8)) * (yB < om.jy ? 1 : 1);
        const x = mx + u * wB, y = yB;
        if (Math.abs(x - mx) < mw + 1 && y > my - 3.2 && y < my + 2.8 + G.lip * 2.4) continue;
        if (kaak && y < om.jy - 1 && Math.abs(x) < B - 3) continue;
        const sg = x < mx ? -1 : 1, ln = (kort ? 1.1 : 2) * (0.7 + ruis(i, 79) * 0.6), dx = -sg * Math.min(0.6, Math.abs(x - mx) * 0.05) * ln;
        const d = kroes ? pad(H).M(x - 0.5, y).Q(x, y + 0.7, x + 0.5, y).d : pad(H).M(x, y).Q(x + dx * 0.2 + sg * 0.2, y + ln * 0.5, x + dx, y + ln).d;
        if (sg > 0 || i % 3 === 0) dk += d; else lc += d;
      }
      inn.push(S(dk, mix(bk.d, '#000000', donker ? 0.3 : 0.1), kort ? 0.32 : 0.42, kort ? 0.85 : 0.7), S(lc, glansK, kort ? 0.3 : 0.4, kort ? 0.6 : 0.55));
    }
    if (!kort) inn.push(...textuur(mx, (G.ny + onder) / 2 + 2, om.jx - 1.5, (onder - G.ny) / 2 - 1, c.hoog ? 22 : 12));
    // wangrand: binnen de baard een band die naar de huid verloopt
    const binnen = binnenE(0);
    const wang = kaak ? c.gl(binnen, false) : c.gl(binnen.slice(0, 4), false) + c.gl(binnen.slice(-4), false);
    inn.push(S(wang, mix(bk.b, sk.b, 0.55), c.laag ? 2 : 3, kort ? 0.5 : 0.6));
    if (G.huidIn && c.mid) {
      // losse stoppels op de wang boven de rand en op de hals onder de kaak
      let st = '';
      const zij = kaak ? binnen : binnen.slice(0, 4).concat(binnen.slice(-4));
      zij.forEach(([x, y], i) => { for (let j = 0; j < (c.hoog ? 6 : 4); j++) { const ox = (ruis(i * 6 + j, 51) - 0.5) * 3, oy = -0.8 - ruis(i * 6 + j, 53) * 2.6; st += ellips(x + ox - Math.sign(x) * 0.6, y + oy, 0.22, 0.22, H); } });
      G.huidIn.push(F(st, bk.b, 0.45));
    }
    if (kort) {
      // halfdoorzichtig in het knippad van het gezicht: de vorm van wang en kaak (huidschaduw) blijft zichtbaar, met echte
      // stoppels erin; over de kaaklijn steken haartjes, zodat de omtrek van het gezicht niet als een rand door de baard loopt
      const kk = L._hulp.L_van(bk.b) > 0.5 ? mix(bk.s, bk.d, 0.25) : bk.b;          // blond: in de schaduwtint, anders verdwijnt hij in de huid
      const kern = [F(vormE(1.6), kk, c.laag ? 0 : 0.14), F(vormE(0.7), kk, c.laag ? 0 : 0.2), F(vormE(0), kk, (c.laag ? 0.72 : 0.5) + (sk.L < 50 ? 0.22 : 0)), F(vormE(-0.9), bk.d, c.laag ? 0 : 0.16)].concat(inn.filter(Boolean));
      if (c.mid) {
        // stoppels: korrel als bij stoppels-zwaar, maar dichter
        let dd = ''; const n = c.hoog ? 260 : 130;
        for (let i = 0; i < n; i++) {
          const u = ruis(i, 11) * 2 - 1, v = ruis(i, 23);
          const yB = lerp(kaak ? om.jy - 3 : G.ny + 0.4, onder - 0.4, v), wB = yB < om.jy ? B - 1.6 : lerp(om.jx + 0.4, om.kinW + 0.6, Math.min(1, (yB - om.jy) / Math.max(1, onder - om.jy)));
          const x = mx + u * wB, y = yB;
          if (Math.abs(x - mx) < mw + 0.6 && y > my - 2.4 && y < my + 2.6 + G.lip * 2.2) continue;
          if (kaak && y < om.jy - 1 && Math.abs(x) < B - 3.2) continue;
          dd += ellips(x, y, 0.22, 0.22, H);
        }
        kern.push(F(dd, mix(bk.d, '#000000', 0.15), 0.55));
      }
      if (G.huidIn) G.huidIn.push(...kern); else V.vlak(laag0, vormE(0), bk.b, 0.6);
      if (!c.laag) {
        let hr = '';
        const bu = buitenE(-vol).slice(1, -1), m = c.hoog ? 40 : 20;
        for (let i = 0; i < m; i++) {
          const t2 = i / (m - 1) * (bu.length - 1), j = Math.min(bu.length - 2, Math.floor(t2)), f = t2 - j;
          const x = lerp(bu[j][0], bu[j + 1][0], f), y = lerp(bu[j][1], bu[j + 1][1], f), sg = x < mx ? -1 : 1, ln = 0.8 + ruis(i, 83) * 0.8;
          hr += pad(H).M(x, y - ln * 0.6).L(x - sg * ln * 0.2, y + ln * 0.6).d;
        }
        V.lijn(laag0, hr, mix(bk.b, bk.d, 0.3), c.hoog ? 0.3 : 0.4, 0.85);
      }
    } else {
      // haartjes over de onderrand en langs de kaak (geen omtrek)
      if (!c.laag) {
        let hr = '';
        const bu = buitenE(0).slice(1, -1), m = c.hoog ? 44 : 22;
        for (let i = 0; i < m; i++) {
          const t2 = i / (m - 1) * (bu.length - 1), j = Math.min(bu.length - 2, Math.floor(t2)), f = t2 - j;
          const x = lerp(bu[j][0], bu[j + 1][0], f), y = lerp(bu[j][1], bu[j + 1][1], f), sg = x < mx ? -1 : 1, ln = 1.2 + ruis(i, 83) * 1.4;
          hr += pad(H).M(x + sg * 0.2, y - ln * 0.8).Q(x + sg * 0.1, y, x - sg * ln * 0.25, y + ln * 0.6).d;
        }
        V.lijn(laag0, hr, bk.b, c.hoog ? 0.35 : 0.5, 0.9);
        V.lijn(laag0, verschuif(hr, 0.3, 0.2), bk.d, c.hoog ? 0.3 : 0.4, 0.6);
      }
      V.vorm(laag0, vormE(0, true), bk, Object.assign({ in: inn.filter(Boolean) }, bopt, { rw: 0, lw: 0, hx: 0.5, hy: 0.2 }));
    }
    if (!kaak) snor(false, true);
  }

  /* ================================================================ hoofdbedekking ==== */
  // Vaste keuze zonder bonus (stijlbesluit 11 december: straatstijl, niets religieus): beanie (via hoofddeksel 'muts'),
  // bandana (gevouwen over de kruin, geknoopt in de nek), wikkel (hoog geknoopt), durag (satijn, band over het voorhoofd)
  // en hoofdband (sportband over het haar). Wikkel en durag bedekken het haar; de rest laat het eronder zien.
  function bedekking(c, hb) {
    const { G, H, B, V, sk } = c;
    const sd = tonenStof(hb.kleur.c), mid = c.mid;
    const s = hb.soort;
    if (s === 'bandana') {
      const buiten = [[-B - 1.6, -7], [-B - 2.2, -16], [-B * 0.8 - 1.6, -24.6], [-B * 0.35, -28.6], [B * 0.3, -28.8], [B * 0.8 + 1.8, -24.4], [B + 2.2, -16], [B + 1.6, -7]];
      const lijn = [[B + 0.4, -7.6], [B - 1.2, -11.6], [B * 0.5, -14], [0, -14.6], [-B * 0.5, -14], [-B + 1.2, -11.6], [-B - 0.4, -7.6]];
      const inn = [F(c.el(B * 0.55, -17, 7, 8), sd.d, 0.35), F(c.el(-B * 0.4, -24, 6, 3), sd.h, 0.45)];
      // plooien naar de knoop achter, en een paisleyrandje als stippellijn langs de zoom
      inn.push(S(c.gl([[-B * 0.4, -14.6], [-B * 0.9, -18], [-B - 1.6, -15]], false) + c.gl([[B * 0.4, -14.6], [B * 0.9, -18.6], [B + 1.8, -15]], false) + c.gl([[-B * 0.1, -27], [B * 0.5, -22], [B + 1.8, -12]], false), sd.s, 1, 0.7));
      if (mid) inn.push(S(c.gl(lijn.slice(1, -1).map(([x, y]) => [x, y - 1.4]), false), mix(sd.b, '#f2ead8', 0.6), 0.6, 0.7, { dash: [0.6, 1.1] }));
      V.vorm('bedekking', c.gl(buiten.concat(lijn), true, 0.85), sd, { sx: 3.4, sy: 1.6, hx: 1.3, hy: 0.9, rw: 1.3, lod: c.lg, in: inn, lijnD: c.gl(buiten.concat(lijn.slice(0, 1)), false, 0.85) });
      // knoop en punten achter het hoofd, links zichtbaar naast de nek
      V.vorm('haar-achter', c.gl([[-B - 1, -10], [-B - 5.6, -8], [-B - 7.4, 0], [-B - 4.6, 1.6], [-B - 3.6, -3], [-B - 1, -3]], true), sd, { sx: 1.4, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0, lod: c.lg });
      overgang(c, lijn);
      return;
    }
    if (s === 'hoofdband') {
      // badstof sportband over het haar, net boven de wenkbrauwen; het haar puilt erboven uit
      const yb = -14.2, h = 3.2;
      const d = c.gl([[-B - 1.4, yb + 4], [-B * 0.5, yb - 0.4], [0, yb - 1], [B * 0.5, yb - 0.4], [B + 1.4, yb + 4], [B + 1.6, yb + 4 - h], [B * 0.5, yb - 0.4 - h], [0, yb - 1 - h], [-B * 0.5, yb - 0.4 - h], [-B - 1.6, yb + 4 - h]], true);
      const inn = [S(c.gl([[-B, yb + 2.2 - h * 0.5], [0, yb - 1 - h * 0.5], [B, yb + 2.2 - h * 0.5]], false), mix(sd.b, '#ffffff', 0.55), 0.7, mid ? 0.7 : 0)];
      if (mid) { let r = ''; for (let i = -7; i <= 7; i++) r += pad(H).M(i * B / 7.5, yb - 0.6 + Math.pow(i / 7, 2) * 3.2).L(i * B / 7.5, yb - 0.6 - h + Math.pow(i / 7, 2) * 3.2).d; inn.push(S(r, sd.s, 0.45, 0.55)); }
      V.vorm('bedekking', d, sd, { sx: 1.4, sy: 1, hx: 0.6, hy: 0.5, rw: 1, lod: c.lg, in: inn });
      if (G.huidIn) G.huidIn.push(F(pad(H).M(-B, yb + 3.6).Q(0, yb - 0.6, B, yb + 3.6).Q(0, yb + 1.6, -B, yb + 3.6).Z().d, sk.d, 0.3));
      return;
    }
    if (s === 'wikkel') {
      // hoog geknoopte wikkel: volume boven, schuine plooien, knoop voor op de kruin; oren blijven vrij
      const buiten = [[-B - 1.4, -4], [-B - 2.4, -14], [-B - 2.6, -24], [-B * 0.6 - 2, -33], [-3, -38], [4, -38.6], [B * 0.6 + 2.4, -34], [B + 2.8, -24], [B + 2.4, -14], [B + 1.4, -4]];
      const lijn = [[B - 0.4, -4], [B - 1.2, -9], [B * 0.55, -13.2], [0, -14.2], [-B * 0.55, -13.2], [-B + 1.2, -9], [-B + 0.4, -4]];
      const inn = [F(c.el(B * 0.5, -18, 8, 10), sd.d, 0.35), F(c.el(-B * 0.45, -26, 6, 4), sd.h, 0.45)];
      if (mid) inn.push(S(c.gl([[-B - 1, -12], [-6, -22], [2, -33]], false) + c.gl([[B + 1, -14], [4, -21], [-3, -31]], false) + c.gl([[-B - 1.6, -20], [-4, -28], [3, -36]], false), sd.s, 1.1, 0.7),
        S(c.gl([[-B, -10], [-5, -18], [1, -27]], false), sd.h, 0.9, 0.5));
      V.vorm('bedekking', c.gl(buiten.concat(lijn), true, 0.85), sd, { sx: 4, sy: 1.8, hx: 1.4, hy: 1, rw: 1.4, lod: c.lg, in: inn, lijnD: c.gl(buiten, false, 0.85) });
      V.vorm('bedekking', c.gl([[-4.6, -27], [-1, -31.6], [3.6, -30.6], [5.6, -26.4], [1.6, -23.6], [-3, -24]], true), sd, { sx: 1.4, sy: 0.8, hx: 0.8, hy: 0.6, rw: 0.8, lod: c.lg, in: [S(c.gl([[-3, -27.4], [0.6, -28.6], [4, -26.6]], false), sd.d, 0.8, 0.7)] });
      overgang(c, lijn);
      return;
    }
    // durag: strak, satijnglans, middennaad, band over het voorhoofd, de punten achter in de nek
    const buiten = [[-B - 0.8, 0], [-B - 1.2, -10], [-B * 0.9 - 1, -20], [-B * 0.45 - 0.6, -26.4], [0, -27.8], [B * 0.45 + 0.6, -26.4], [B * 0.9 + 1, -20], [B + 1.2, -10], [B + 0.8, 0]];
    const lijn = [[B - 0.6, 0], [B - 1.2, -6], [B - 2, -11.4], [B * 0.5, -14], [0, -14.6], [-B * 0.5, -14], [-B + 2, -11.4], [-B + 1.2, -6], [-B + 0.6, 0]];
    for (const sg of [-1, 1]) V.vorm('bedekking-om', c.gl([[sg * (B - 1), 6], [sg * (B + 2.4), 10], [sg * (B + 3.4), 30], [sg * (B + 0.4), 32], [sg * (B - 2), 14]], true), sd, { sx: 1.6, sy: 0.8, hx: 0.8, hy: 0.5, rw: sg > 0 ? 1 : 0, lod: c.lg });
    const inn = [F(c.el(B * 0.5, -16, 7, 9), sd.d, 0.35)];
    inn.push(F(pad(H).M(-B * 0.7, -21).Q(-B * 0.3, -25.6, B * 0.1, -25.8).Q(-B * 0.3, -24, -B * 0.7, -21).Z().d, mix(sd.h, '#ffffff', 0.4), 0.55));
    if (mid) inn.push(S(c.gl([[0, -27.6], [0.2, -20], [0.4, -14.6]], false), sd.d, 0.9, 0.8));
    V.vorm('bedekking', c.gl(buiten.concat(lijn), true, 0.85), sd, { sx: 3, sy: 1.4, hx: 1.2, hy: 0.9, rw: 1.4, lod: c.lg, in: inn, lijnD: c.gl(buiten, false, 0.85) });
    V.vorm('bedekking', c.gl([[-B + 0.4, -9.8], [-B * 0.5, -13.6], [0, -14.4], [B * 0.5, -13.6], [B - 0.4, -9.8], [B - 0.8, -12.4], [B * 0.5, -16.4], [0, -17.2], [-B * 0.5, -16.4], [-B + 0.8, -12.4]], true), sd,
      { sx: 1, sy: 0.6, hx: 0.6, hy: 0.4, rw: 0.6, lod: c.lg, lw: 1 });
    overgang(c, lijn);
  }

  /* ================================================================ hoed (voorbeeld voor de profielen) ==== */
  // Eenvoudige pet, muts, hoed en capuchon om de hoedprofielen te tonen en te testen. De echte hoofddeksels komen uit de
  // snitfamilie hoed (M3-K); die leest hoedProfiel() voor schaal, hoogte en wat er van het haar te zien blijft.
  function hoofddeksel(c, soort, kleur, laagNaam) {
    const HL = laagNaam || 'hoofddeksel';
    const { B, V, H, G, sk } = c, pr = c.hoed;
    const sd = tonenStof(kleur || '#3a3d42'), s = pr.schaal, hg = pr.hoogte;
    const R = (B + 1.6) * s, yR = soort === 'muts' ? -11.6 : -13;
    if (soort === 'capuchon') {
      const r = 1 + (pr.profiel === 'volume' ? 0.15 : 0);
      const buiten = [[-B - 7 * r, 18], [-B - 8 * r, 0], [-B - 7 * r, -18], [-B * 0.6 - 4 * r, -30 - 2 * r], [0, -33 - 2 * r], [B * 0.6 + 4 * r, -30 - 2 * r], [B + 7 * r, -18], [B + 8 * r, 0], [B + 7 * r, 18]];
      const binnen = [[B + 2.8 * r, 16], [B + 3.4 * r, 0], [B + 2.6 * r, -14], [B * 0.5, -22 - 2 * r], [0, -23 - 2 * r], [-B * 0.5, -22 - 2 * r], [-B - 2.6 * r, -14], [-B - 3.4 * r, 0], [-B - 2.8 * r, 16]];
      V.vorm('hoed-achter', c.gl(buiten, true), sd, { sx: 3, sy: 1, hx: 0, hy: 0, rw: 0, lod: c.lg, in: [F(c.gl(binnen, true), sd.d, 0.9)] });
      // binnen loopt tegen buiten in (anders geen gat voor het gezicht bij de nonzero-vulling)
      V.vorm(HL, c.gl(buiten, true) + c.gl(binnen, true), sd, { sx: 3.4, sy: 1.4, hx: 1.4, hy: 1, rw: 1.4, lod: c.lg,
        in: [S(c.gl(binnen, false), sd.h, 1.4, 0.5), S(c.gl([[-B * 0.6, -27], [0, -30], [B * 0.6, -27]], false), sd.s, 1, 0.5)] });
      return;
    }
    const top = (soort === 'muts' ? -31.5 : soort === 'hoed' ? -33 : -29.6) - (hg - 1) * 8;
    const kroon = [[-R, yR], [-R - 0.4, yR - 6], [-R * 0.82, top + 5], [-R * 0.4, top + 0.6], [0, top], [R * 0.4, top + 0.6], [R * 0.82, top + 5], [R + 0.4, yR - 6], [R, yR]];
    const inn = [F(c.el(R * 0.5, (yR + top) / 2 + 2, R * 0.5, 7), sd.d, 0.35), F(c.el(-R * 0.4, top + 5, R * 0.4, 2.6), sd.h, 0.4)];
    // schaduw van de rand op het voorhoofd (in het knippad van het gezicht)
    if (G.huidIn) G.huidIn.push(F(pad(H).M(-B - 1, yR).L(B + 1, yR).L(B + 1, yR + (soort === 'pet' ? 4.6 : 2.6)).Q(0, yR + (soort === 'pet' ? 6 : 3.4), -B - 1, yR + 2.6).Z().d, sk.d, 0.38));
    if (soort === 'pet') {
      if (c.mid) inn.push(S(c.gl([[0, top], [0, yR]], false) + c.gl([[-R * 0.5, top + 1.4], [-R * 0.6, yR]], false) + c.gl([[R * 0.5, top + 1.4], [R * 0.6, yR]], false), sd.d, 0.6, 0.6));
      V.vorm(HL, c.gl(kroon, true, 0.9), sd, { sx: 3.4, sy: 1.6, hx: 1.3, hy: 1, rw: 1.3, lod: c.lg, in: inn });
      V.vorm(HL, c.el(0, top + 0.6, 1.2, 0.7), sd, { sx: 0.4, sy: 0.3, hx: 0, hy: 0, rw: 0, lod: c.lg, lw: 0.8 });
      // klep naar voren: plat ovaal onder de rand, onderkant donker
      V.vorm(HL, c.gl([[-R * 0.92, yR - 0.4], [0, yR - 1.4], [R * 0.92, yR - 0.4], [R * 0.6, yR + 2.8], [0, yR + 4.4], [-R * 0.6, yR + 2.8]], true, 0.9), sd,
        { sx: 1.6, sy: 1.6, hx: 0.8, hy: 0.6, rw: 0.8, lod: c.lg, in: [F(c.gl([[-R * 0.7, yR + 1.6], [0, yR + 2.4], [R * 0.7, yR + 1.6], [R * 0.5, yR + 3.2], [0, yR + 4.4], [-R * 0.5, yR + 3.2]], true), sd.d, 0.6)] });
    } else if (soort === 'muts') {
      if (c.mid) { let r = ''; for (let i = -6; i <= 6; i++) r += pad(H).M(i * R / 6.5, yR - 0.4).L(i * R / 6.5 * 1.02, yR - 4.6).d; inn.push(S(r, sd.s, 0.7, 0.7)); }
      inn.push(S(c.gl([[-R - 0.2, yR - 4.8], [0, yR - 5.8], [R + 0.2, yR - 4.8]], false), sd.d, 1, 0.6));
      V.vorm(HL, c.gl(kroon, true, 0.9), sd, { sx: 3.4, sy: 1.6, hx: 1.3, hy: 1, rw: 1.3, lod: c.lg, in: inn });
    } else {
      // hoed: kroon met deuk, band, brede rand
      kroon[4] = [0, top + 1.6];
      V.vorm(HL, c.gl([[-R * 1.75, yR + 0.6], [0, yR - 1.6], [R * 1.75, yR + 0.6], [R * 1.2, yR + 2.6], [0, yR + 3.4], [-R * 1.2, yR + 2.6]], true), sd, { sx: 2, sy: 1.2, hx: 0.8, hy: 0.6, rw: 0.8, lod: c.lg });
      inn.push(F(pad(H).M(-R - 0.3, yR - 1).L(R + 0.3, yR - 1).L(R + 0.4, yR - 4).L(-R - 0.4, yR - 4).Z().d, mix(sd.b, '#000000', 0.45), 0.9));
      V.vorm(HL, c.gl(kroon.map(([x, y]) => [x * 0.9, y]), true, 0.9), sd, { sx: 3, sy: 1.4, hx: 1.2, hy: 0.9, rw: 1.2, lod: c.lg, in: inn });
    }
    // volume: het haar puilt onder de rand uit bij de slapen
    if (c.hoed.haar === 'puilt') for (const sg of [-1, 1]) {
      const d = c.gl(rafel([[sg * (B - 1), yR + 0.4], [sg * (R + 3.4), yR + 1], [sg * (R + 4.6), yR + 8], [sg * (B + 3), yR + 13]], c.tex, c.zaad + sg, 1.2).concat([[sg * (B - 0.6), yR + 10]]), true);
      V.vorm('haar-voor', d, c.ht, { sx: 1.6, sy: 1, hx: 0.6, hy: 0.4, rw: sg > 0 ? 1 : 0, lod: c.lg, in: krullen(c, sg * (B + 2), yR + 6, 3, 4, 12, 0.8, 20 + sg) });
    }
  }

  /* ================================================================ opzij en van achteren ==== */
  // Opzij kijkt de persoon naar rechts (+x is voor). Groepen kapsels delen een vorm; textuur, kleur, glans en tint komen uit
  // dezelfde bouwstenen als het vooraanzicht. Hoeden (pet, muts, hoed, capuchon) tekent de snitfamilie hoed opzij en achter.
  const GROEP = { kaal: 'kaal', millimeter: 'scheer', kalend: 'scheer', fade: 'fade', cornrows: 'rijen', 'kort-klassiek': 'kort', zijscheiding: 'kort',
    undercut: 'slick', 'krullen-kort': 'kort', 'kort-natuurlijk': 'kort', afro: 'vol', 'afro-fade': 'vol', bob: 'los', 'halflang-los': 'los', 'lang-los': 'los',
    twists: 'streng', locs: 'streng', 'box-braids': 'streng', paardenstaart: 'staart', knot: 'knot' };
  const LENGTE = { bob: 20, 'halflang-los': 34, 'lang-los': 58, twists: 22, locs: 56, 'box-braids': 70 };
  function startAanzicht(V, k, spec, G, T, o) {
    const c = maakCtx(V, k, spec, G, T);
    o = o || {};
    STAP_F = c.laag ? 2.6 : 1;
    c.groep = GROEP[c.kap] || 'kort';
    c.hb = spec.haar.hoofdbedekking;
    c.dekt = !!c.hb && (c.hb.soort === 'wikkel' || c.hb.soort === 'durag');
    c.k2 = c.tex === 'kroes' ? 2 : c.tex === 'krullend' ? 1 : 0;
    // onder een hoed (snit-hoed of beanie/bandana): het haar blijft plat onder de kroon, een knot zakt naar de nek, een
    // capuchon laat geen haar zien (advies 03 §3.7); zo steekt er niets door de hoed
    const hs = ['pet', 'muts', 'hoed', 'capuchon', 'helm'].includes(o.hoed) ? o.hoed : c.hb && (c.hb.soort === 'beanie' || c.hb.soort === 'capuchon') ? 'muts' : c.hb && c.hb.soort === 'bandana' ? 'pet' : null;
    c.hoedSoort = hs;
    if (hs) { c.hoed = hoedProfiel(spec, hs); if (c.groep === 'knot') c.groep = 'knotlaag'; }
    return c;
  }
  function textuurIn(c, gidsen, cx, cy, rx, ry, n) {
    return GLANST(c.tex) ? strengen(c, gidsen, c.hoog ? 14 : 9) : krullen(c, cx, cy, rx, ry, c.hoog ? n : Math.round(n * 0.6), c.k2 === 2 ? 0.8 : 1.3, 30);
  }

  function tekenZij(V, k, spec, G, T, stm, o) {
    const i0 = V.items.length;
    zijTekenen(V, k, spec, G, T, stm, o);
    fijn(V, i0, G && G.huidIn);
  }
  function zijTekenen(V, k, spec, G, T, stm, o) {
    const c = startAanzicht(V, k, spec, G, T, o), { ht, sk } = c;
    baardZij(c);
    if (!c.dekt && c.groep !== 'kaal' && c.hoedSoort !== 'capuchon') {
      const gr = c.groep, dik0 = gr === 'vol' ? (c.kap === 'afro' ? 10 : 7) : gr === 'scheer' || gr === 'rijen' ? 0.6 : gr === 'fade' ? 2.6 : gr === 'slick' ? 3.6 : gr === 'streng' ? 2.6 : 2.4 * c.vol + c.k2;
      const dik = c.hoedSoort ? Math.min(dik0, gr === 'vol' ? 3 : 0.8) : dik0;
      const lang = LENGTE[c.kap] || 0;
      // achterlaag van los haar en strengen
      if (gr === 'los') {
        const tot = lang, br = 2 + c.k2 * 2.4;
        const eind = punten(-6, tot, -24 - br, tot - 3, 4, 2.6, c.zaad, c.tex);
        const pts = rafel([[0, -24], [-14, -27], [-23 - br * 0.5, -13], [-24 - br, 6], [-25 - br, tot * 0.7]], c.tex, c.zaad, 1.1).concat(eind.reverse(), [[-5, tot * 0.5], [-3, 12], [-6, 0]]);
        V.vorm('haar-achter', c.gl(pts, true, 0.85), ht, { sx: 3, sy: 1.2, hx: 1.2, hy: 0.8, rw: 0, lod: c.lg, in: [F(c.el(-14, tot * 0.4, 7, tot * 0.4), ht.d, 0.4)].concat(textuurIn(c, [[[-14, -24], [-20, -8], [-22, tot * 0.5], [-22, tot - 2]], [[-6, -10], [-10, 6], [-12, tot * 0.6], [-10, tot]]], -14, tot * 0.4, 8, tot * 0.4, 30)) });
      }
      if (gr === 'streng') {
        let d = '';
        const n = c.laag ? 5 : 9;
        for (let i = 0; i < n; i++) { const x0 = -6 - i * 1.7, y0 = -22 + i * 2.6, tot = lang - ruis(i, c.zaad) * 8; d += c.gl([[x0, y0], [x0 - 5, y0 + 10], [x0 - 4 - i * 0.6, tot]], false); }
        const w = c.kap === 'locs' ? 2.6 : c.kap === 'twists' ? 2.2 : 1.7;
        V.lijn('haar-achter', d, ht.l, w + 1, 1); V.lijn('haar-achter', d, ht.b, w, 1);
        if (c.mid) { V.lijn('haar-achter', verschuif(d, -w * 0.25, 0), ht.h, w * 0.3, 0.6); V.lijn('haar-achter', d, c.kap === 'box-braids' ? ht.d : ht.s, w * 0.9, 0.55, null, { dash: c.kap === 'box-braids' ? [0.6, 0.9] : [1.4, 1.2] }); }
      }
      // kap: voorhoofd, kruin, achterhoofd tot de nek; haarlijn voor het oor zonder omtrek
      const voor = gr === 'slick' ? -16.4 : -14.6, nek = gr === 'los' || gr === 'streng' ? 8 : 4;
      const buiten = [[12.6, voor], [10.6, -24 - dik * 0.6], [-1, -28 - dik], [-14, -25.4 - dik * 0.8], [-21 - dik * 0.5, -14], [-21.6 - dik * 0.3, -2], [-18 - dik * 0.2, nek]];
      const binnen = [[-13, nek - 2], [-9.6, -4.6], [-5, -8], [-1.6, -4.4], [0, 0.6], [2.4, -8.6], [8, -13.6], [11.4, voor + 1.6]];
      if (gr === 'scheer' || gr === 'rijen') {
        V.vlak('haar-voor', c.gl(buiten.concat(binnen), true, 0.85), mix(sk.b, ht.b, gr === 'rijen' ? 0.35 : 0.62), 0.92);
        if (gr === 'rijen') { let d = ''; for (let i = 0; i < 4; i++) d += c.gl([[10 - i * 1.6, -15 - i * 3.2], [-4, -24 + i * 3.4], [-17 + i * 0.4, -16 + i * 4.6]], false); V.lijn('haar-voor', d, ht.l, 2.6, 1); V.lijn('haar-voor', d, ht.b, 2, 1); if (c.mid) V.lijn('haar-voor', d, ht.d, 1.8, 0.7, null, { dash: [0.7, 0.9] }); }
        if (c.kap === 'kalend') V.vlak('haar-voor', c.el(4, -24, 8, 3.4), sk.b, 0.9);
      } else {
        const inn = textuurIn(c, [[[11, -15], [4, -24 - dik * 0.5], [-8, -26 - dik * 0.7], [-18, -16]], [[4, -11], [-2, -18], [-12, -20 - dik * 0.3], [-19, -8]], [[-2, -6], [-8, -10], [-14, -10], [-19, 0]]], -4, -18 - dik * 0.4, 13 + dik * 0.4, 8 + dik * 0.4, 40)
          .concat(kruinLicht(c, -25 - dik * 0.6, 0.5), tintIn(c));
        if (gr === 'slick' && c.mid) inn.push(F(pad(c.H).M(8, -22).Q(-2, -30 - dik * 0.4, -14, -26).Q(-2, -27, 8, -22).Z().d, ht.gl, 0.45));
        if (gr === 'fade' || gr === 'slick' || c.kap === 'afro-fade') {
          // zijkant opgeschoren: de kap houdt boven op, de zijkant is een zachte tint over de huid
          V.vlak('haar-voor', c.gl([[11, -13], [-4, -15], [-19, -12], [-20.6, -3], [-18, 4], [-13, 2], [-9.6, -4.6], [-5, -8], [-1.6, -4.4], [0, 0.6], [2.4, -8.6], [8, -13]], true, 0.85), mix(sk.b, ht.b, 0.5), 0.75);
          massa(c, 'haar-voor', buiten.slice(0, 5).concat([[-20, -12]]), [[-6, -15.4], [4, -14.6], [11.4, voor + 1.6]], inn, { schaal: 0.7 });
        } else massa(c, 'haar-voor', buiten, binnen, inn, { schaal: gr === 'vol' ? 1.4 : 0.8 });
      }
      if (gr === 'staart') {
        const pts = rafel([[-15, -22], [-22, -20], [-27, -8], [-28, 10]], c.tex, c.zaad, 0.8).concat(punten(-28, 10, -22, 12, 2, 2.6, c.zaad, c.tex).slice(1), [[-22, -4], [-17, -16]]);
        V.vorm('haar-achter', c.gl(pts, true, 0.85), ht, { sx: 2, sy: 1, hx: 0.8, hy: 0.6, rw: 0, lod: c.lg, in: [F(c.el(-24, 0, 2.6, 8), ht.d, 0.4)].concat(c.mid && GLANST(c.tex) ? [S(c.gl([[-19, -18], [-24, -8], [-25, 6]], false), ht.h, 1, 0.5)] : []) });
        if (c.mid) V.lijn('haar-voor', pad(c.H).M(-14.6, -23.6).L(-16.8, -19.4).d, mix(ht.d, '#000000', 0.3), 1.4, 0.9);
      }
      if (gr === 'knotlaag') V.vorm('haar-voor', c.el(-20, 2, 5, 4.6), ht, { sx: 1.4, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0, lod: c.lg });
      if (gr === 'knot') V.vorm('haar-voor', c.gl(rafel([[-14, -24], [-18, -31], [-10, -36], [-3, -31], [-6, -25]], c.tex, c.zaad, 0.6), true, 0.9), ht, { sx: 1.6, sy: 0.8, hx: 0.8, hy: 0.6, rw: 0, lod: c.lg, in: [F(c.el(-9, -29, 4, 2.6), ht.d, 0.35)] });
    } else if (c.groep === 'kaal' && !c.hb) V.vlak('haar-voor', c.el(-2, -21, 7, 2.4), sk.gl, 0.3);
    if (c.hb) bedekkingZij(c);
  }

  function baardZij(c) {
    const t = c.spec.haar.baard; if (t === 'geen') return;
    const { V, G } = c, bk = tonenHaar(c.spec.haar.baardKleur), sk = c.sk, kinY = G.kinY, my = G.my;
    const tex = c.tex === 'kroes' || c.tex === 'krullend' ? c.tex : 'golvend';
    const donker = sk.L < 45 && L._hulp.L_van(bk.b) < 0.3;
    if (t.startsWith('stoppels')) {
      V.vlak('baard', c.gl([[-2, 6], [6, 11], [14, my + 1.6], [16, kinY - 3], [13.6, kinY + 0.4], [8, kinY + 1], [1, kinY - 2], [-4, 14]], true), mix(sk.s, bk.b, 0.55), t === 'stoppels-zwaar' ? 0.32 : 0.18);
      return;
    }
    const snor = () => V.vorm('snor', c.gl([[13.4, my - 1.6], [16.4, my - 2.6], [17.4, my - 1.2], [17, my - 0.2], [13.6, my - 0.4]], true), bk, { sx: 0.6, sy: 0.5, hx: 0.4, hy: 0.3, rw: 0, lod: c.lg, lw: 1 });
    if (t === 'snor' || t === 'potloodsnor') { snor(); return; }
    if (t === 'kinbaardje') { V.vorm('baard', c.gl([[15, my + 2.6], [16.4, my + 3], [16.2, my + 6], [14.6, my + 5.6]], true), bk, { sx: 0.6, sy: 0.4, rw: 0, lod: c.lg, lw: 1 }); return; }
    const vol = t === 'lange-baard' ? 12 : t === 'volle-baard' ? 4 : t === 'kortebaard' ? 1.8 : 1;
    const kaak = t === 'kaakbaard', sik = t === 'sik' || t === 'hoefijzer', kort = kaak || t === 'kortebaard';
    const laag0 = t === 'lange-baard' ? 'baard-voor' : 'baard';
    if (sik) {
      const pts = [[12.6, my - 0.6], [16.6, my + 2], [16.2 + vol * 0.2, kinY], [13.4, kinY + 1.6], [10.6, kinY - 1], [11.6, my + 1]];
      V.vorm('baard', c.gl(rafel(pts, tex, 7, 0.6), true, 0.85), bk, { sx: 1.6, sy: 1, hx: 0.6, hy: 0.4, rw: 0, lod: c.lg, lw: 0.8 });
      snor(); return;
    }
    // ronde 4: de baard volgt de kaak van het profiel (zelfde punten als gezicht.hoofdZij), loopt onder de kaak op de hals uit
    // en aan de wang zacht weg; geen omtrek, haartjes over de onderrand
    const g = c.spec.gezicht, kk = { smal: -1.2, gewoon: 0, breed: 1.4 }[g.kaak], kn = { rond: 0, spits: 1, gespleten: 0.4 }[g.kin], oud = (G.ld || 0) >= 3 ? 1 : 0;
    const kaakLijn = [[15.6 + kn * 0.6, kinY - 3.4], [13.6 + kn * 0.4, kinY + 0.4], [8, kinY + 1.2 + oud], [1.4 + kk, kinY - 1.8 + kk * 0.3], [-6, 16]];
    const vorm = (e) => {
      const ond = kaakLijn.map(([x, y], i) => [x + (i < 2 ? vol * 0.25 + e * 0.4 : 0), y + (i === 0 ? vol * 0.3 : vol * (i === 4 ? 0.25 : 0.6)) + e * 0.8]);
      const wang = kaak ? [[-3.2 - e * 0.3, 4 - e], [2, 9 - e], [8, 12.4 - e], [13.4, kinY - 4.6 - e * 0.6]]
        : [[-3.4 - e * 0.3, -1.4 - e], [-1.2, 5.6 - e], [5, 8.6 - e * 1.1], [11.2, my - 1.6 - e * 0.6], [13.4, my - 0.4], [15.2, my + 2.6], [16, my + 2.8]];
      const voor = kaak ? [] : [[16.4 + e * 0.3, my + 3.6]];
      const achter = [[-6.6 - e * 0.4, 14 + e * 0.6], [-5.2 - e * 0.4, 6]];
      return { pts: wang.concat(voor, ond, achter), ond };
    };
    if (!c.laag && !kort) V.vlak(laag0, c.gl(vorm(1.6).pts, true, 0.85), mix(bk.b, sk.s, 0.35), 0.22);
    V.vlak(laag0, c.gl(vorm(0.8).pts, true, 0.85), mix(bk.b, sk.s, 0.35), kort ? 0.25 : 0.32);
    const v0 = vorm(0);
    const inn = [F(c.gl([[4, kinY - 3], [12, kinY - 1], [14, kinY + vol * 0.6], [6, kinY + vol * 0.8]], true), bk.d, 0.4)];
    if (c.mid) {
      let dk = '', lc = '';
      const n = c.hoog ? 40 : 20;
      for (let i = 0; i < n; i++) {
        const x = lerp(-4, 15, ruis(i, 91)), y0 = kaak ? lerp(10, kinY - 2, (x + 4) / 19) : lerp(2, my + 2, (x + 4) / 19), y = lerp(y0, kinY + vol * 0.5, ruis(i, 93)), ln = kort ? 1 : 1.8;
        const d = pad(c.H).M(x, y).Q(x + 0.4, y + ln * 0.5, x + 0.8 + (x > 8 ? 0.4 : 0), y + ln).d;
        if (i % 3) dk += d; else lc += d;
      }
      inn.push(S(dk, bk.d, 0.4, 0.7), S(lc, donker ? bk.gl : bk.h, 0.4, 0.5));
    }
    V.vorm(laag0, c.gl(kort ? v0.pts : rafel(v0.pts, tex === 'golvend' ? 'steil' : tex, 7, 0.4), true, 0.85), kort ? Object.assign({}, bk, { b: mix(bk.b, sk.b, 0.25) }) : bk,
      { sx: 1.6, sy: 1, hx: 0, hy: 0, rw: 0, lod: c.lg, lw: 0, in: inn });
    if (!c.laag) {
      let hr = '';
      const o = v0.ond.concat(v0.pts.slice(-2)), m = c.hoog ? 30 : 16;
      for (let i = 0; i < m; i++) {
        const t2 = i / (m - 1) * (o.length - 1), j = Math.min(o.length - 2, Math.floor(t2)), f = t2 - j;
        const x = lerp(o[j][0], o[j + 1][0], f), y = lerp(o[j][1], o[j + 1][1], f), ln = (kort ? 0.8 : 1.4) * (0.7 + ruis(i, 97) * 0.6);
        hr += pad(c.H).M(x - 0.3, y - ln * 0.7).Q(x, y, x + 0.4, y + ln * 0.5).d;
      }
      V.lijn(laag0, hr, bk.b, c.hoog ? 0.35 : 0.45, 0.9);
    }
    if (!kaak) snor();
  }

  function bedekkingZij(c) {
    const { V } = c, hb = c.hb, sd = tonenStof(hb.kleur.c), s = hb.soort, mid = c.mid;
    const vorm = (laag, pts, inn, opt) => V.vorm(laag, c.gl(pts, true, 0.85), sd, Object.assign({ sx: 2.6, sy: 1.2, hx: 1, hy: 0.8, rw: 1, lod: c.lg, in: (inn || []).filter(Boolean) }, opt || {}));
    if (s === 'beanie') vorm('bedekking', [[15.4, -11], [13, -23], [2, -31], [-12, -29], [-21, -18], [-22.6, -5], [-13, -8], [0, -11.4]], [F(c.el(-6, -20, 9, 6), sd.d, 0.3), mid && S(c.gl([[-22, -9], [-4, -13.6], [15, -14]], false), sd.d, 1.2, 0.6)]);
    else if (s === 'bandana') { vorm('bedekking', [[15, -12.4], [11.4, -23], [-2, -29.4], [-16, -24], [-21.6, -12], [-14, -9.4], [-2, -13], [8, -15]], [F(c.el(-8, -20, 8, 5), sd.d, 0.3)]); vorm('bedekking-achter', [[-19, -12], [-25, -9], [-27, 2], [-23.6, 2], [-21, -4]]); }
    else if (s === 'capuchon') vorm('bedekking', [[14, -13], [12, -25], [0, -33], [-16, -30], [-26, -16], [-28, 2], [-24, 20], [-12, 22], [-8, 8], [-14, -4], [-12, -14], [2, -17]],
      [F(c.el(-12, -8, 10, 14), sd.d, 0.35), mid && S(c.gl([[13, -13], [10, -24], [0, -31]], false), sd.h, 1.2, 0.5)]);
    else if (s === 'hoofdband') vorm('bedekking', [[14.8, -14.6], [-19.6, -16], [-20.6, -12.4], [15, -11]], [mid && S(c.gl([[14, -12.8], [-19, -14.2]], false), mix(sd.b, '#ffffff', 0.5), 0.7, 0.6)], { lw: 1 });
    else if (s === 'wikkel') vorm('bedekking', [[14.6, -11], [13, -24], [4, -36], [-8, -38], [-18, -30], [-22, -16], [-20, -4], [-10, -6], [2, -11]], [F(c.el(-6, -24, 9, 8), sd.d, 0.3), mid && S(c.gl([[-20, -8], [-6, -22], [6, -34]], false) + c.gl([[-18, -20], [-6, -30], [4, -36]], false), sd.s, 1, 0.7)]);
    else { // durag
      vorm('bedekking', [[14.2, -12], [11, -24], [-2, -28.6], [-15, -25.4], [-21.4, -13], [-21.6, -2], [-13, -4], [-2, -10], [8, -13.6]], [F(c.el(-8, -18, 9, 6), sd.d, 0.3), F(c.gl([[4, -24], [-6, -27.6], [-14, -24], [-6, -25.4]], true), mix(sd.h, '#ffffff', 0.4), 0.5)]);
      vorm('bedekking-achter', [[-20, -6], [-25, -2], [-27, 16], [-23, 18], [-21, 4]]);
    }
  }

  function tekenAchter(V, k, spec, G, T, stm, o) {
    const i0 = V.items.length;
    achterTekenen(V, k, spec, G, T, stm, o);
    fijn(V, i0, G && G.huidIn);
  }
  function achterTekenen(V, k, spec, G, T, stm, o) {
    const c = startAanzicht(V, k, spec, G, T, o), { ht, sk, B } = c, gr = c.groep;
    if (!c.dekt && gr !== 'kaal' && c.hoedSoort !== 'capuchon') {
      const lang = LENGTE[c.kap] || 0;
      const dik0 = gr === 'vol' ? (c.kap === 'afro' ? 10 : 7) : gr === 'scheer' || gr === 'rijen' ? 0.5 : gr === 'fade' ? 2.4 : gr === 'slick' ? 3.4 : 2.4 * c.vol + c.k2;
      const dik = c.hoedSoort ? Math.min(dik0, gr === 'vol' ? 3 : 0.8) : dik0;
      const nekY = gr === 'scheer' || gr === 'rijen' || gr === 'fade' || gr === 'slick' ? 10 : 13;
      // kap over het achterhoofd met een haarlijn in de nek (geen omtrek daar)
      const buiten = [[-B - dik * 0.4 - 0.4, 2], [-B * 0.94 - dik, -18], [-B * 0.5 - dik * 0.5, -26 - dik * 0.8], [0, -27 - dik], [B * 0.5 + dik * 0.5, -26 - dik * 0.8], [B * 0.94 + dik, -18], [B + dik * 0.4 + 0.4, 2]];
      const nek = [[B * 0.8, nekY - 2], [B * 0.4, nekY], [0, nekY + 0.8], [-B * 0.4, nekY], [-B * 0.8, nekY - 2]];
      if (gr === 'los' || gr === 'streng') {
        const tot = lang, br = B + 3 + c.k2 * 2.4;
        if (gr === 'los') {
          const eind = punten(br + 1, tot - 2, -br - 1, tot - 2, 7, 3, c.zaad, c.tex);
          const pts = rafel([[-br, -6], [-B - dik, -19], [0, -27.4 - dik], [B + dik, -19], [br, -6], [br + 1.6, tot * 0.6]], c.tex, c.zaad, 1.1).concat(eind, rafel([[-br - 1.6, tot * 0.6], [-br, -6]], c.tex, c.zaad + 4, 1.1));
          const g = [[[0, -27], [-B * 0.5, -18], [-B * 0.8, tot * 0.4], [-B * 0.9, tot - 2]], [[0, -27], [0, -12], [-1, tot * 0.5], [0, tot]], [[0, -27], [B * 0.5, -18], [B * 0.8, tot * 0.4], [B * 0.9, tot - 2]]];
          const inn = [F(c.el(B * 0.4, tot * 0.45, B * 0.6, tot * 0.45), ht.d, 0.3)].concat(textuurIn(c, g, 0, tot * 0.35, br - 2, tot * 0.5, 60), kruinLicht(c, -24, 0.7), tintIn(c, -26, tot));
          V.vorm('haar-voor', c.gl(pts, true, 0.85), ht, { sx: 3.4, sy: 1.4, hx: 1.2, hy: 0.8, rw: 0, lod: c.lg, in: inn.concat([randLicht(c, c.gl(pts, false, 0.85), ht.r, 1.4)]).filter(Boolean) });
          return achterBedekking(c);
        }
        massa(c, 'haar-voor', buiten, nek, [F(c.el(-B * 0.3, -20, B * 0.6, 3), ht.h, 0.25)], { schaal: 0.5 });
        let d = '';
        const n = c.laag ? 7 : c.kap === 'box-braids' ? 18 : 13;
        for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1, x0 = u * (B - 1), tt = tot - ruis(i, c.zaad) * 8; d += c.gl([[x0 * 0.7, -20 + Math.abs(u) * 6], [x0 * 1.05, 0], [x0 * 1.12 + u * 2, tt]], false); }
        const w = c.kap === 'locs' ? 2.6 : c.kap === 'twists' ? 2.2 : 1.7;
        V.lijn('haar-voor', d, ht.l, w + 1, 1); V.lijn('haar-voor', d, ht.b, w, 1);
        if (c.mid) { V.lijn('haar-voor', verschuif(d, -w * 0.25, 0), ht.h, w * 0.3, 0.6); V.lijn('haar-voor', d, c.kap === 'box-braids' ? ht.d : ht.s, w * 0.9, 0.55, null, { dash: c.kap === 'box-braids' ? [0.6, 0.9] : [1.4, 1.2] }); }
        return achterBedekking(c);
      }
      if (gr === 'scheer' || gr === 'rijen') {
        V.vlak('haar-voor', c.gl(buiten.concat(nek), true, 0.85), mix(sk.b, ht.b, gr === 'rijen' ? 0.35 : 0.62), 0.92);
        if (gr === 'rijen') { let d = ''; for (let i = 0; i < 7; i++) { const u = (i / 6) * 2 - 1; d += c.gl([[u * B * 0.45, -26], [u * B * 0.7, -12], [u * B * 0.35, nekY - 1]], false); } V.lijn('haar-voor', d, ht.l, 2.4, 1); V.lijn('haar-voor', d, ht.b, 1.8, 1); if (c.mid) V.lijn('haar-voor', d, ht.d, 1.6, 0.7, null, { dash: [0.7, 0.9] }); }
        return achterBedekking(c);
      }
      const inn = textuurIn(c, [[[0, -27 - dik], [-B * 0.5, -20], [-B * 0.7, -6], [-B * 0.7, nekY - 2]], [[0, -27 - dik], [0, -16], [0, -4], [0, nekY]], [[0, -27 - dik], [B * 0.5, -20], [B * 0.7, -6], [B * 0.7, nekY - 2]]], 0, -12, B + dik * 0.5, 12 + dik * 0.3, 60)
        .concat(kruinLicht(c, -25 - dik * 0.6, 0.6), tintIn(c));
      if ((gr === 'fade' || gr === 'slick' || c.kap === 'afro-fade') && !c.hoedSoort) {
        V.vlak('haar-voor', c.gl([[-B - 0.3, -7], [B + 0.3, -7], [B + 0.3, 2], [B * 0.8, 8], [0, 9.4], [-B * 0.8, 8], [-B - 0.3, 2]], true), mix(sk.b, ht.b, 0.45), 0.6);
        V.vlak('haar-voor', c.gl([[-B - 0.3, -7], [B + 0.3, -7], [B + 0.2, -2], [0, -1], [-B - 0.2, -2]], true), mix(sk.b, ht.b, 0.7), 0.6);
        massa(c, 'haar-voor', [[-B - 0.2, -5]].concat(buiten.slice(1, -1), [[B + 0.2, -5]]), [[B * 0.6, -5.6], [0, -4.4], [-B * 0.6, -5.6]], inn, { schaal: 0.7 });
      } else massa(c, 'haar-voor', buiten, nek, inn, { schaal: gr === 'vol' ? 1.4 : 0.8 });
      if (gr === 'staart') {
        const pts = rafel([[-3.6, -22], [-4.6, -6], [-4, 14], [-2, 26]], c.tex, c.zaad, 0.8).concat([[0, 30]], rafel([[2, 26], [4, 14], [4.6, -6], [3.6, -22]], c.tex, c.zaad + 2, 0.8));
        V.vorm('haar-voor', c.gl(pts, true, 0.85), ht, { sx: 1.6, sy: 0.8, hx: 0.8, hy: 0.6, rw: 0, lod: c.lg, in: [F(c.el(1.4, 6, 1.8, 14), ht.d, 0.4)].concat(c.mid && GLANST(c.tex) ? [S(c.gl([[-1.6, -18], [-2.4, 4], [-1, 22]], false), ht.h, 1, 0.5)] : []) });
        if (c.mid) V.lijn('haar-voor', pad(c.H).M(-3.6, -22.4).L(3.6, -22.4).d, mix(ht.d, '#000000', 0.3), 1.6, 0.9);
      }
      if (gr === 'knotlaag') V.vorm('haar-voor', c.el(0, 9, 5.4, 4.6), ht, { sx: 1.4, sy: 0.8, hx: 0.6, hy: 0.4, rw: 0, lod: c.lg });
      if (gr === 'knot') V.vorm('haar-voor', c.gl(rafel([[-6, -28], [-5, -35], [0, -37], [5, -35], [6, -28], [0, -26]], c.tex, c.zaad, 0.6), true, 0.9), ht, { sx: 1.6, sy: 0.8, hx: 0.8, hy: 0.6, rw: 0, lod: c.lg, in: [S(c.gl([[-4.6, -31], [0, -33.6], [4.6, -31]], false), ht.s, 0.8, 0.6)] });
    }
    return achterBedekking(c);
  }
  function achterBedekking(c) {
    if (!c.hb) return;
    const { V, B } = c, hb = c.hb, sd = tonenStof(hb.kleur.c), s = hb.soort, mid = c.mid;
    const vorm = (laag, pts, inn, opt) => V.vorm(laag, c.gl(pts, true, 0.85), sd, Object.assign({ sx: 2.6, sy: 1.2, hx: 1, hy: 0.8, rw: 1, lod: c.lg, in: (inn || []).filter(Boolean) }, opt || {}));
    if (s === 'beanie') vorm('bedekking', [[-B - 1.6, -4], [-B - 1.2, -19], [0, -30], [B + 1.2, -19], [B + 1.6, -4], [0, -3]], [mid && S(c.gl([[-B - 1, -9], [0, -8], [B + 1, -9]], false), sd.d, 1.2, 0.6)]);
    else if (s === 'bandana') { vorm('bedekking', [[-B - 1.4, -9], [-B - 1, -20], [0, -29], [B + 1, -20], [B + 1.4, -9], [0, -6]], [F(c.el(B * 0.4, -16, 6, 6), sd.d, 0.3)]); vorm('bedekking', [[-3, -9], [3, -9], [4, -5], [2, 6], [0, 2], [-2, 6], [-4, -5]]); }
    else if (s === 'capuchon') vorm('bedekking', [[-B - 6, 22], [-B - 7.4, 0], [-B - 6, -18], [-B * 0.6 - 3.4, -30], [0, -33], [B * 0.6 + 3.4, -30], [B + 6, -18], [B + 7.4, 0], [B + 6, 22]],
      [F(c.el(B * 0.5, 0, 6, 18), sd.d, 0.35), mid && S(c.gl([[0, -33], [0.4, -10], [0, 20]], false), sd.s, 1, 0.6)]);
    else if (s === 'hoofdband') vorm('bedekking', [[-B - 1.2, -15.6], [B + 1.2, -15.6], [B + 1.4, -12], [-B - 1.4, -12]], [], { lw: 1 });
    else if (s === 'wikkel') vorm('bedekking', [[-B - 2, -2], [-B - 2.6, -20], [-6, -36], [6, -37], [B + 2.6, -20], [B + 2, -2]], [F(c.el(B * 0.4, -18, 8, 10), sd.d, 0.3), mid && S(c.gl([[-B, -6], [-4, -20], [4, -34]], false) + c.gl([[B, -8], [2, -22], [-6, -34]], false), sd.s, 1, 0.7)]);
    else { vorm('bedekking', [[-B - 0.8, 0], [-B - 1, -19], [0, -28], [B + 1, -19], [B + 0.8, 0], [0, 2]], [F(c.el(-B * 0.3, -20, 5, 3), mix(sd.h, '#ffffff', 0.4), 0.45), mid && S(c.gl([[0, -28], [0, 0]], false), sd.d, 0.9, 0.8)]); vorm('bedekking', [[-3, 0], [3, 0], [4, 26], [-4, 26]]); }
  }

  const uit = { teken, tekenZij, tekenAchter, hoedProfiel, KAPSELS_GETEKEND, PROFIEL };
  if (NODE) module.exports = uit;
  else wortel.OW.Persoon.haar = uit;
}(typeof globalThis !== 'undefined' ? globalThis : this));
