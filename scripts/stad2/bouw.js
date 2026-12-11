#!/usr/bin/env node
'use strict';
// Bouwscript van de stad (04 §3.4): kaartbron → chunks. Draait in Node met dezelfde bouwdoos als de browser (gevel.js, gb.js).
//   node scripts/stad2/bouw.js [--bron bron/stad2/kaart/ams.json] [--uit public/stad2/chunks] [--geen-dwaal]
// Uitvoer: public/stad2/chunks/kaart.json (bouwhash, bestanden, start, plekken) en public/stad2/chunks/<hash>/{n,m,a,v}/…bin
// (gzip), plus kaart-256.png. Bij een fout in de controle (controleer.js) komt er geen uitvoer.
//   n/c_CX_CZ.bin  recepten van de panden per vak, props als instances (12 B)
//   m/c_CX_CZ.bin  grond (wegdek, stoepen, kades, kademuren, bruggen, tuinen), water, LOD1 per vak, nachtkaart 256²
//   a/c_CX_CZ.bin  vloer-raster met spans, lijnen, cirkels, emmers
//   v/s_SX_SZ.bin  silhouetten en grond buiten het gebied (altijd geladen)
// Wegen: een keten = vakken die bij een knoop doorlopen (`door`); banden uit het profiel als verschoven polylijnen. Een vak
// dat op een doorgaande weg of een plein eindigt wordt teruggeknipt op de rand daarvan, en de knippunten komen als hoekpunt
// in die rand (geen T-naden, geen gaten: de gatentest in controleer.js telt dat na).
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const G = require('./geo.js');

const WORTEL = path.join(__dirname, '..', '..');
const SRC = path.join(WORTEL, 'public', 'stad2', 'src');
const laad = rel => import(pathToFileURL(path.join(SRC, rel)).href);
const CH = 128, VAK = 64;

async function bouw(opties = {}) {
  const t0 = Date.now();
  const THREE = await import(pathToFileURL(path.join(SRC, '..', 'vendor', 'three.module.min.js')).href);
  const { GB, kleur, zaad } = await laad('bouw/gb.js');
  const { pand, maakRecept } = await laad('bouw/gevel.js');
  const { LAAG, AMS, PROFIELEN, PLEIN, WATER, TUIN } = await laad('bouw/stijlen.js');
  const F = await laad('wereld/formaat.js');
  const { SOORTEN, BOTS, LICHT, boomLod1 } = await laad('bouw/props.js');
  const { lod1 } = await laad('bouw/lod1.js');
  const { BIT } = await laad('wereld/vloer.js');

  const bronPad = opties.bron || path.join(WORTEL, 'bron', 'stad2', 'kaart', 'ams.json');
  const bronTekst = fs.readFileSync(bronPad, 'utf8');
  const bron = JSON.parse(bronTekst);
  const fouten = [], waarsch = [];
  const fout = t => fouten.push(t);

  const gebied = bron.gebied;
  const inGebied = (cx, cz) => cx >= gebied.cx[0] && cx <= gebied.cx[1] && cz >= gebied.cz[0] && cz <= gebied.cz[1];
  const chunkVan = (x, z) => [Math.floor(x / CH), Math.floor(z / CH)];
  const ckey = (cx, cz) => `c_${String(cx).padStart(2, '0')}_${String(cz).padStart(2, '0')}`;
  const chunkLijst = []; for (let cz = gebied.cz[0]; cz <= gebied.cz[1]; cz++) for (let cx = gebied.cx[0]; cx <= gebied.cx[1]; cx++) chunkLijst.push([cx, cz]);
  const per = new Map(chunkLijst.map(([cx, cz]) => [ckey(cx, cz), { cx, cz, x0: cx * CH, z0: cz * CH, grond: new GB(4, 8192), water: new GB(4, 1024), lod1: [0, 1, 2, 3].map(() => new GB(4, 2048)),
    recepten: [[], [], [], []], lod0: [0, 1, 2, 3].map(() => ({ opaak: new GB(4, 16384), glas: new GB(4, 4096), stukken: [] })), props: [], lijnen: [], cirkels: [], lampen: [], wegdek: [], brugdek: [], blokTris: [], waterTris: [], deuren: [] }]));
  const vakVan = (c, x, z) => (x - c.x0 >= VAK ? 1 : 0) + (z - c.z0 >= VAK ? 2 : 0);

  // ------------------------------------------------------------------ ketens
  const K = new Map(bron.knopen.map(k => [k.id, { ...k, armen: [] }]));
  const V = new Map(bron.vakken.map(v => [v.id, v]));
  for (const v of bron.vakken) { K.get(v.van).armen.push(v.id); K.get(v.naar).armen.push(v.id); }
  const pleinen = new Map(bron.pleinen.map(p => [p.id, { ...p, omtrek: p.omtrek.map(q => q.slice()), extra: [] }]));
  function volgend(kid, vid) {
    const k = K.get(kid); if (k.door && k.door.includes(vid)) return k.door.find(x => x !== vid);
    if (!k.door && !k.plein && k.armen.length === 2) { const o = k.armen.find(x => x !== vid); if (V.get(o).profiel === V.get(vid).profiel) return o; }
    return null;
  }
  const ketens = [], ketenVan = new Map(), gezien = new Set();
  for (const v0 of bron.vakken) {
    if (gezien.has(v0.id)) continue;
    // terug naar het begin
    let v = v0.id, k = v0.van, n = 0;
    while (n++ < 500) { const u = volgend(k, v); if (!u || u === v0.id) break; const uv = V.get(u); k = uv.van === k ? uv.naar : uv.van; v = u; }
    // v is het eerste vak, k de knoop aan het begin
    const delen = []; let start = k, cur = v, kk = k;
    while (cur && !gezien.has(cur)) {
      gezien.add(cur); const vv = V.get(cur), om = vv.van !== kk; delen.push({ v: vv, om }); kk = om ? vv.van : vv.naar;
      cur = volgend(kk, cur);
    }
    const prof = PROFIELEN[delen[0].v.profiel]; if (!prof) { fout(`onbekend profiel ${delen[0].v.profiel}`); continue; }
    const spiegel = !!delen[0].v.spiegel !== delen[0].om;
    for (const d of delen) if ((!!d.v.spiegel !== d.om) !== spiegel || d.v.profiel !== delen[0].v.profiel) fout(`keten met wisselend profiel bij ${d.v.id}`);
    const pts = [];
    for (const d of delen) { const l = d.om ? d.v.lijn.slice().reverse() : d.v.lijn; for (const p of l) if (!pts.length || G.len(G.sub(p, pts[pts.length - 1])) > 1e-6) pts.push(p.slice()); }
    const banden = spiegel ? prof.banden.slice().reverse() : prof.banden.slice();
    const W = banden.reduce((s, b) => s + b.b, 0); const off = [-W / 2]; for (const b of banden) off.push(off[off.length - 1] + b.b);
    const keten = { id: ketens.length, vakken: delen.map(d => d.v.id), naam: delen[0].v.naam, profiel: delen[0].v.profiel, prof, banden, spiegel, W, off, pts,
      lijnen: off.map(o => G.verschuif(pts, o)), begin: start, eind: kk, brug: !!prof.brug, extra: { L: [], R: [] }, knip: { begin: null, eind: null } };
    keten.orig = keten.lijnen.map(l => l.map(q => q.slice()));
    ketens.push(keten); for (const d of delen) ketenVan.set(d.v.id, keten);
  }

  // ------------------------------------------------------------------ knippen op doorgaande wegen en pleinen
  // doelrand: { soort:'keten', keten, kant:'L'|'R' } of { soort:'plein', plein }
  function doelVan(keten, kid, eind) {
    const k = K.get(kid);
    if (k.plein) return { soort: 'plein', plein: pleinen.get(k.plein) };
    if (k.door && !keten.vakken.some(v => k.door.includes(v))) {
      const t = ketenVan.get(k.door[0]);
      // kant: wijst de arm (van de knoop af) naar rechts van de doorgaande weg?
      const p = keten.pts, a = eind ? p[p.length - 1] : p[0], b = eind ? p[p.length - 2] : p[1], dir = G.eenheid(G.sub(b, a));
      let best = 1e9, nr = [0, 0];
      for (let i = 1; i < t.pts.length; i++) { const d = G.afstandSeg(a, t.pts[i - 1], t.pts[i]).d; if (d < best) { best = d; nr = G.rechts(G.eenheid(G.sub(t.pts[i], t.pts[i - 1]))); } }
      return { soort: 'keten', keten: t, kant: dir[0] * nr[0] + dir[1] * nr[1] > 0 ? 'R' : 'L' };
    }
    return null;
  }
  const randLijn = d => d.soort === 'plein' ? [...d.plein.omtrek, d.plein.omtrek[0]] : (d.kant === 'L' ? d.keten.lijnen[0] : d.keten.lijnen[d.keten.lijnen.length - 1]);
  for (const kt of ketens) for (const eind of [false, true]) {
    const d = doelVan(kt, eind ? kt.eind : kt.begin, eind); if (!d) continue;
    const rand = randLijn(d), punten = [];
    for (let b = 0; b < kt.lijnen.length; b++) {
      const l = eind ? kt.lijnen[b].slice().reverse() : kt.lijnen[b].slice();
      // eerst een stuk terug verlengen: een schuin aankomende arm begint met een rand die al voorbij de doelrand ligt
      { const dd = G.eenheid(G.sub(l[1], l[0])); l.unshift([l[0][0] - dd[0] * kt.W, l[0][1] - dd[1] * kt.W]); }
      let hit = null;
      for (let i = 1; i < l.length && !hit; i++) for (let j = 1; j < rand.length; j++) { const s = G.snij(l[i - 1], l[i], rand[j - 1], rand[j]); if (s && (!hit || s.t < hit.t)) hit = { ...s, i }; }
      if (!hit) { fout(`keten ${kt.naam || kt.id}: band ${b} raakt de rand bij ${eind ? kt.eind : kt.begin} niet`); continue; }
      const nieuw = [hit.p, ...l.slice(hit.i).filter(q => G.len(G.sub(q, hit.p)) > 1e-4)];
      kt.lijnen[b] = eind ? nieuw.reverse() : nieuw;
      const ins = { p: hit.p, idx: -1 }; punten.push(ins);
      if (d.soort === 'plein') d.plein.extra.push(ins); else d.keten.extra[d.kant].push(ins);
    }
    kt.knip[eind ? 'eind' : 'begin'] = { doel: d, punten };
  }
  // knippunten in de randen voegen (op het segment dat het dichtst bij ligt, op volgorde langs het segment)
  function voegIn(lijn, extra, gesloten = false) {
    const per = new Map();
    for (const e of extra) {
      let best = 1e9, bi = 0, bt = 0;
      const n = gesloten ? lijn.length : lijn.length - 1;
      for (let i = 0; i < n; i++) { const a = lijn[i], b = lijn[(i + 1) % lijn.length], r = G.afstandSeg(e.p, a, b); if (r.d < best) { best = r.d; bi = i; bt = r.t; } }
      if (best > 0.01) fout(`knippunt ligt ${best.toFixed(3)} m naast de rand`);
      if (!per.has(bi)) per.set(bi, []); per.get(bi).push({ e, t: bt });
    }
    const uit = [];
    for (let i = 0; i < lijn.length; i++) {
      uit.push(lijn[i]);
      const l = per.get(i); if (l) for (const q of l.sort((a, b) => a.t - b.t)) { q.e.idx = uit.length; uit.push(q.e.p); }
    }
    return uit;
  }
  for (const kt of ketens) {
    kt.randL = voegIn(kt.lijnen[0], kt.extra.L); kt.randR = voegIn(kt.lijnen[kt.lijnen.length - 1], kt.extra.R);
    // na het invoegen verwijzen idx naar de rand; de eigen eindpunten blijven de eerste en laatste
  }
  for (const p of pleinen.values()) p.rand = voegIn(p.omtrek, p.extra, true);
  // stuk rand tussen twee knippunten (zonder de eindpunten), in de volgorde van a naar b
  function tussen(d, a, b) {
    const rand = d.soort === 'plein' ? d.plein.rand : (d.kant === 'L' ? d.keten.randL : d.keten.randR);
    if (!a || !b) return [];
    let i = a.idx, j = b.idx; if (i < 0 || j < 0) return [];
    if (d.soort === 'plein') {
      // gesloten: de korte weg
      const n = rand.length, vooruit = (j - i + n) % n, achter = (i - j + n) % n;
      const uit = []; if (vooruit <= achter) for (let k = (i + 1) % n; k !== j; k = (k + 1) % n) uit.push(rand[k]); else for (let k = (i - 1 + n) % n; k !== j; k = (k - 1 + n) % n) uit.push(rand[k]);
      return uit;
    }
    return i < j ? rand.slice(i + 1, j) : rand.slice(j + 1, i).reverse();
  }
  const doelBand = d => d.soort === 'plein' ? PLEIN : (d.kant === 'L' ? d.keten.banden[0] : d.keten.banden[d.keten.banden.length - 1]);

  // ------------------------------------------------------------------ grond: banden, pleinen, stoepranden, kademuren
  // rits: een band tussen twee polylijnen (links L, rechts R met de kapranden ervoor en erachter) als driehoeksstrook,
  // steeds de kant met het kleinste volgende punt langs de as. Dekt precies de band (geen lange splinters zoals earcut).
  // parameter van een punt op zijn eigen (ongeknipte) randlijn: segmentnummer + t. Links en rechts zijn verschuivingen van
  // dezelfde as, dus punt i links hoort bij punt i rechts: zo is de volgorde exact.
  const parOp = (lijn, p) => { let best = 1e9, s = 0; for (let i = 1; i < lijn.length; i++) { const r = G.afstandSeg(p, lijn[i - 1], lijn[i]); if (r.d < best - 1e-9) { best = r.d; s = i - 1 + r.t; } } return s; };
  function rits(oL, oR, L, R, nVoor, nNa) {
    const sL = L.map(p => parOp(oL, p)), sR = R.map((p, k) => k < nVoor || k >= R.length - nNa ? 0 : parOp(oR, p));
    for (let k = 0; k < nVoor; k++) sR[k] = sR[nVoor] - (nVoor - k) * 1e-6;
    for (let k = 0; k < nNa; k++) sR[R.length - nNa + k] = sR[R.length - nNa - 1] + (k + 1) * 1e-6;
    for (let i = 1; i < sL.length; i++) if (sL[i] < sL[i - 1]) sL[i] = sL[i - 1];
    for (let i = 1; i < sR.length; i++) if (sR[i] < sR[i - 1]) sR[i] = sR[i - 1] + 1e-9;
    const uit = []; let i = 0, j = 0;
    const tri = (a, b, c) => { if (Math.abs(G.oppervlak([a, b, c])) > 1e-9) uit.push([a, b, c]); };
    while (i < L.length - 1 || j < R.length - 1) {
      if (j === R.length - 1 || (i < L.length - 1 && sL[i + 1] <= sR[j + 1])) { tri(L[i], R[j], L[i + 1]); i++; }
      else { tri(L[i], R[j], R[j + 1]); j++; }
    }
    return uit;
  }
  const triangulate = poly => {
    const v2 = poly.map(p => new THREE.Vector2(p[0], p[1]));
    return THREE.ShapeUtils.triangulateShape(v2, []).map(t => t.map(i => poly[i]));
  };
  const alleWegdek = [];    // { tri, y, band }
  const waterPolys = bron.water.map(w => w.omtrek);
  const inWater = p => waterPolys.some(w => G.binnen(p, w));
  const muren = [];          // kademuren { a, b, y, n }
  const randen = [];         // stoepranden { a, b, y0, y1, n }
  const kadeLijnen = [];     // waterkant als botslijn
  const brugLijnen = [];
  for (const kt of ketens) {
    if (kt.brug) continue;
    const nb = kt.banden.length;
    for (let b = 0; b < nb; b++) {
      const L = b === 0 ? kt.randL : kt.lijnen[b], R = b === nb - 1 ? kt.randR : kt.lijnen[b + 1];
      const capE = kt.knip.eind ? tussen(kt.knip.eind.doel, kt.knip.eind.punten[b], kt.knip.eind.punten[b + 1]) : [];
      const capB = kt.knip.begin ? tussen(kt.knip.begin.doel, kt.knip.begin.punten[b + 1], kt.knip.begin.punten[b]) : [];
      const band = kt.banden[b];
      // met een kap (de rand van de doorgaande weg loopt hier krom) kan de kap hol of bol zijn: dan earcut op de hele band
      // (zulke armen zijn kort); anders de rits
      const tris = capB.length || capE.length ? G.knip(triangulate([...L, ...capE, ...R.slice().reverse(), ...capB]), 10) : G.knip(rits(kt.orig[b], kt.orig[b + 1], L, R, 0, 0), 24);
      for (const tri of tris) alleWegdek.push({ tri, y: band.y, band, keten: kt.id });
      // stoeprand tussen banden met een ander peil
      if (b > 0 && kt.banden[b - 1].y !== band.y) {
        const l = kt.lijnen[b], hoog = Math.max(band.y, kt.banden[b - 1].y), laag = Math.min(band.y, kt.banden[b - 1].y);
        for (let i = 1; i < l.length; i++) randen.push({ a: l[i - 1], b: l[i], y0: laag, y1: hoog, links: kt.banden[b - 1].y < band.y });
      }
      // knipranden: deze band tegen de band van het doel
      for (const kn of [kt.knip.begin, kt.knip.eind]) {
        if (!kn || !kn.punten[b + 1]) continue; const db = doelBand(kn.doel); if (db.y === band.y) continue;
        const a = kn.punten[b].p, c = kn.punten[b + 1].p, pts = [a, ...tussen(kn.doel, kn.punten[b], kn.punten[b + 1]), c];
        for (let i = 1; i < pts.length; i++) randen.push({ a: pts[i - 1], b: pts[i], y0: Math.min(db.y, band.y), y1: Math.max(db.y, band.y), punt: G.lerp(kt.pts[0], kt.pts[kt.pts.length - 1], .5), hoogDoel: db.y > band.y });
      }
    }
    // kademuren: buitenranden waar water naast ligt
    for (const [rand, kant] of [[kt.randL, -1], [kt.randR, 1]]) {
      const band = kant < 0 ? kt.banden[0] : kt.banden[nb - 1];
      for (let i = 1; i < rand.length; i++) {
        const a = rand[i - 1], b = rand[i], d = G.eenheid(G.sub(b, a)), n = G.rechts(d).map(v => v * kant), m = G.lerp(a, b, .5);
        if (G.len(G.sub(b, a)) < 1e-4) continue;
        if (inWater([m[0] + n[0] * 0.6, m[1] + n[1] * 0.6])) { muren.push({ a, b, y: band.y, n }); kadeLijnen.push([a, b]); }
      }
    }
  }
  // pleinen zijn hier rechthoeken met punten op de randen: waaier vanuit het midden (earcut laat bij punten op één lijn gaten)
  for (const p of pleinen.values()) {
    const m = p.rand.reduce((s, q) => [s[0] + q[0] / p.rand.length, s[1] + q[1] / p.rand.length], [0, 0]);
    for (let i = 0; i < p.rand.length; i++) { const a = p.rand[i], b = p.rand[(i + 1) % p.rand.length]; if (G.len(G.sub(a, b)) > 1e-6) alleWegdek.push({ tri: [m, a, b], y: PLEIN.y, band: PLEIN, plein: p.id }); }
  }

  // ------------------------------------------------------------------ bruggen (brugdek als extra span boven het water)
  const brugDelen = [];   // { quads: [[p00,p01,p11,p10,y0,y1]] } voor vloer en botsing
  const brugGB = new GB(4, 4096);   // wereldcoördinaten; later per chunk verdeeld op het midden
  const bruggen = [];
  for (const kt of ketens) {
    if (!kt.brug) continue;
    const pr = kt.prof, nb = kt.banden.length, N = 12, yE = 0.11;
    const yOp = f => yE + (pr.dek - yE) * Math.sin(Math.PI * f);
    const op = (b, f) => { const l = kt.lijnen[b], a = l[0], c = l[l.length - 1]; return G.lerp(a, c, f); };
    const steen = kleur('#8a4a36'), wit = kleur('#e2dccd'), dek = kleur('#8a6a5c');
    const midden = G.lerp(kt.pts[0], kt.pts[kt.pts.length - 1], .5);
    const brug = { midden, delen: [], naam: kt.naam };
    for (let s = 0; s < N; s++) {
      const f0 = s / N, f1 = (s + 1) / N, y0 = yOp(f0), y1 = yOp(f1);
      for (let b = 0; b < nb; b++) {
        const band = kt.banden[b], a0 = op(b, f0), a1 = op(b, f1), c0 = op(b + 1, f0), c1 = op(b + 1, f1);
        if (band.soort === 'muur') {
          const h0 = y0 + pr.borst, h1 = y1 + pr.borst;
          brugGB.laag(LAAG.baksteen);
          brugGB.quad([a0[0], h0, a0[1]], [c0[0], h0, c0[1]], [c1[0], h1, c1[1]], [a1[0], h1, a1[1]], [0, 1, 0], wit);
          // binnen- en buitenkant van de borstwering
          for (const [p, q, nk] of [[a0, a1, b === 0 ? -1 : 1], [c0, c1, b === 0 ? -1 : 1]]) {
            const nrm = G.rechts(G.eenheid(G.sub(q, p)));
            brugGB.quad([p[0], y0 - (p === a0 && b === 0 ? 1.1 : 0), p[1]], [q[0], y1 - (p === a0 && b === 0 ? 1.1 : 0), q[1]], [q[0], h1, q[1]], [p[0], h0, p[1]], [nrm[0] * nk, 0, nrm[1] * nk], steen.clone().multiplyScalar(.85), steen);
          }
        } else {
          brugGB.laag(band.laag);
          brugGB.quad([a0[0], y0, a0[1]], [c0[0], y0, c0[1]], [c1[0], y1, c1[1]], [a1[0], y1, a1[1]], [0, 1, 0], kleur(band.kleur));
          brug.delen.push({ p: [a0, c0, c1, a1], y: [y0, y0, y1, y1] });
        }
      }
      // buitenkant en onderkant: boog met de onderkant op dek − 0,45 in het midden (doorvaart 04 §3.3)
      const L0 = op(0, f0), L1 = op(0, f1), R0 = op(nb, f0), R1 = op(nb, f1);
      const boog = f => { const q = (f - .1) / .8; return q <= 0 || q >= 1 ? WATER.noord - 0.4 : WATER.noord - 0.4 + (pr.dek - 0.45 - WATER.noord + 0.4) * Math.sin(Math.PI * q); };
      brugGB.laag(LAAG.baksteen);
      for (const [p0, p1, kant] of [[L0, L1, -1], [R0, R1, 1]]) {
        const nrm = G.rechts(G.eenheid(G.sub(p1, p0))).map(v => v * kant);
        brugGB.quad([p0[0], boog(f0), p0[1]], [p1[0], boog(f1), p1[1]], [p1[0], y1, p1[1]], [p0[0], y0, p0[1]], [nrm[0], 0, nrm[1]], steen.clone().multiplyScalar(.8), steen);
      }
      brugGB.quad([L0[0], boog(f0), L0[1]], [R0[0], boog(f0), R0[1]], [R1[0], boog(f1), R1[1]], [L1[0], boog(f1), L1[1]], [0, -1, 0], steen.clone().multiplyScalar(.45));
      // lampjes onder de boog (masker = lampgloed)
      if (s % 2 === 1 && boog(f0) > WATER.noord) {
        brugGB.laag(LAAG.effen).masker(1);
        for (const [p, kant] of [[L0, -1], [R0, 1]]) { const nrm = G.rechts(G.eenheid(G.sub(L1, L0))).map(v => v * kant * .05); brugGB.kist(p[0] + nrm[0] - .05, boog(f0) - .05, p[1] + nrm[1] - .05, p[0] + nrm[0] + .05, boog(f0) + .05, p[1] + nrm[1] + .05, kleur('#ffe0b0')); }
        brugGB.masker(0);
      }
    }
    // botslijnen langs de binnenkant van de borstweringen
    brugLijnen.push([op(1, 0), op(1, 1)], [op(nb - 1, 0), op(nb - 1, 1)]);
    bruggen.push(brug);
  }

  // ------------------------------------------------------------------ panden langs de blokranden
  const pandInfo = [];      // per pand: recept (gedecodeerd), info, chunk, vak
  const tmp = { opaak: new GB(4, 8192), glas: new GB(4, 2048), proxy: null };
  const rz = zaad(20261210);
  const STIJL = { 'ams-gracht': 0 };
  const receptVan = dec => ({ b: dec.b, lagen: dec.lagen, diep: dec.diep, bekroning: dec.bekroning, zaad: dec.zaad, luifel: dec.luifel, hoekL: dec.hoekL, hoekR: dec.hoekR });
  for (const blok of bron.blokken) {
    let poly = blok.omtrek.map(p => p.slice()); if (G.oppervlak(poly) < 0) poly.reverse();
    const r = zaad(blok.zaad);
    // zijden: knik > 20° begint een nieuwe zijde
    const n = poly.length, knik = [];
    for (let i = 0; i < n; i++) {
      const a = poly[(i - 1 + n) % n], b = poly[i], c = poly[(i + 1) % n], d1 = G.eenheid(G.sub(b, a)), d2 = G.eenheid(G.sub(c, b));
      if (d1[0] * d2[0] + d1[1] * d2[1] < Math.cos(20 * Math.PI / 180)) knik.push(i);
    }
    if (!knik.length) knik.push(0);
    const zijden = knik.map((s, i) => { const e = knik[(i + 1) % knik.length]; const pts = []; for (let k = s; ; k = (k + 1) % n) { pts.push(poly[k]); if (k === e && pts.length > 1) break; } return { pts, lengte: G.lengte(pts), s, e, diepBegin: 0, diepEind: 0 }; });
    const blokIn = inGebied(...chunkVan(...G.lerp(poly[0], poly[Math.floor(n / 2)], .5))) || zijden.some(z => inGebied(...chunkVan(...z.pts[0])));
    const volgorde = zijden.map((z, i) => i).sort((a, b) => zijden[b].lengte - zijden[a].lengte);
    const klaar = new Set();
    let vorigeBekroning = null;
    for (const zi of volgorde) {
      const z = zijden[zi], voor = zijden[(zi - 1 + zijden.length) % zijden.length], na = zijden[(zi + 1) % zijden.length];
      const inB = klaar.has((zi - 1 + zijden.length) % zijden.length) ? voor.diepEind + 0.3 : 0, inE = klaar.has((zi + 1) % zijden.length) ? na.diepBegin + 0.3 : 0;
      let s = inB; const eind = z.lengte - inE;
      while (eind - s >= AMS.breedte[0]) {
        let rec = maakRecept(r, AMS, { luifel: r() < 0.08 });
        for (let p = 0; p < 4 && rec.bekroning === vorigeBekroning; p++) rec = maakRecept(r, AMS, { luifel: rec.luifel });
        let w = rec.b; const rest = eind - s - w;
        if (rest < AMS.breedte[0]) w = eind - s <= 9.5 ? eind - s : (eind - s) / 2;
        const A = G.op(z.pts, s).p, B = G.op(z.pts, s + w).p, d = G.eenheid(G.sub(B, A)), chord = G.len(G.sub(B, A));
        const mid = G.lerp(A, B, .5), inw = [-d[1], d[0]];
        const ruim = G.straal([mid[0] + inw[0] * .05, mid[1] + inw[1] * .05], inw, poly, 60);
        const diep = Math.max(5, Math.min(rec.diep, ruim * 0.48));
        rec.b = Math.round(chord / 0.0625) * 0.0625; rec.diep = Math.round(diep / 0.125) * 0.125;
        if (s === inB) z.diepBegin = rec.diep;
        z.diepEind = rec.diep;
        // hoekpand: de zijgevel staat aan de straat om de hoek (de andere zijde begint pas achter dit pand) → ramen
        rec.hoekL = s === inB && inB === 0 && zijden.length > 1; rec.hoekR = s + w >= eind - 1e-6 && inE === 0 && zijden.length > 1;
        const [cx, cz] = chunkVan(mid[0], mid[1]);
        const ry = Math.atan2(d[1], d[0]);
        // via het 32-bytes recept heen en terug, zodat alles uit dezelfde getallen komt als de worker straks
        const buf = new DataView(new ArrayBuffer(32)), md = [cx * CH + 64, cz * CH + 64];
        F.schrijfRecept(buf, 0, { ...rec, x: A[0], z: A[1], ry, stijl: STIJL[blok.stijl] || 0 }, md);
        const dec = F.leesRecept(buf, 0, md);
        vorigeBekroning = dec.bekroning;
        s += w;
        if (!blokIn && !inGebied(cx, cz)) { pandInfo.push({ dec, buiten: true, cx, cz, hoogte: 3.75 + (dec.lagen - 1) * 3 + 3, kleur: null }); continue; }
        const m = F.pandMatrix(THREE, dec);
        tmp.opaak.leeg(); tmp.glas.leeg();
        const info = pand(tmp, m, receptVan(dec), AMS);
        pandInfo.push({ dec, info, cx, cz, m: m.clone(), buiten: !inGebied(cx, cz), blok: blok.id });
      }
      klaar.add(zi);
    }
    // tuin (grond in het blok)
    blok._poly = poly;
  }

  // ------------------------------------------------------------------ props langs de ketens
  const props = [];          // { soort, x, z, y, r }
  const mondingen = [];      // knippunten van armen: hier geen paaltjes en bomen
  for (const kt of ketens) for (const kn of [kt.knip.begin, kt.knip.eind]) if (kn) for (const p of kn.punten) mondingen.push(p.p);
  const brugMonden = bruggen.map(b => b.midden);
  for (const kt of ketens) {
    if (kt.brug || !kt.prof.props) continue;
    const L = G.lengte(kt.pts);
    for (const pr of kt.prof.props) {
      const o = kt.spiegel ? kt.W / 2 - pr.d : -kt.W / 2 + pr.d;
      const lijn = G.verschuif(kt.pts, o), Ll = G.lengte(lijn), rr = zaad((kt.id + 1) * 7919 + pr.soort.length);
      for (let s = pr.om / 2; s < Ll - 1; s += pr.om) {
        const { p, d } = G.op(lijn, s);
        if (s < 4 || s > Ll - 4) continue;
        if (mondingen.some(q => G.len(G.sub(q, p)) < pr.vrij + 2)) continue;
        if (brugMonden.some(q => G.len(G.sub(q, p)) < 24) && pr.soort !== 'fiets') continue;
        if (pr.soort === 'fiets' && !brugMonden.some(q => G.len(G.sub(q, p)) < 40)) continue;
        const band = kt.banden[Math.min(kt.banden.length - 1, kt.off.findIndex((x, i) => i > 0 && x >= o) - 1)] || kt.banden[0];
        const ry = Math.atan2(d[1], d[0]);
        const rot = pr.soort === 'boom-iep' ? rr() * 6.28 : pr.soort === 'fiets' ? ry + (kt.spiegel ? 1.2 : -1.2) : pr.soort === 'lantaarn-gevel' ? -ry + (kt.spiegel ? Math.PI : 0) : 0;
        props.push({ soort: pr.soort, x: p[0], z: p[1], y: band.y, r: rot, s: pr.soort === 'boom-iep' ? .8 + rr() * .2 : 1, licht: !!pr.licht });
      }
    }
    void L;
  }

  // ------------------------------------------------------------------ per chunk verdelen
  const midTri = t => [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3];
  const chunkOp = p => per.get(ckey(...chunkVan(p[0], p[1])));
  // grondpunten per bouwer delen (zelfde plek, hoogte, laag en kleur): scheelt ±60% vertices in m
  const grondVert = (gb, p, y, k) => {
    const c = gb._cache || (gb._cache = new Map()), key = `${p[0].toFixed(3)},${p[1].toFixed(3)},${y},${gb._laag},${k.r},${k.g},${k.b}`;
    let i = c.get(key); if (i === undefined) { i = gb.vert(p[0], y, p[1], [0, 1, 0], k); c.set(key, i); } return i;
  };
  const kleurCache = new Map(); const kl = h => { if (!kleurCache.has(h)) kleurCache.set(h, kleur(h)); return kleurCache.get(h); };
  // wegdek (hoogteverloop: AO 0,8 langs gevels zit al in de stoep-kleur, hier alleen de band)
  // voor het vloer-raster: elke driehoek in elke chunk die hij raakt (randen van 2 m marge)
  const raakt = (tri, lijst) => { const xs = tri.map(p => p[0]), zs = tri.map(p => p[1]); for (const c of per.values()) if (Math.max(...xs) >= c.x0 && Math.min(...xs) <= c.x0 + CH && Math.max(...zs) >= c.z0 && Math.min(...zs) <= c.z0 + CH) (c[lijst] || (c[lijst] = [])).push(lijst === 'wegdek' ? tri.w : tri); };
  for (const w of alleWegdek) raakt(Object.assign(w.tri.slice(), { w }), 'wegdek');
  for (const w of alleWegdek) {
    const c = chunkOp(midTri(w.tri)); if (!c) continue;
    const g = c.grond.laag(w.band.laag), k = kl(w.band.kleur);
    const [a, b, d] = w.tri, n = [0, 1, 0];
    const ia = grondVert(g, a, w.y, k), ib = grondVert(g, b, w.y, k), id = grondVert(g, d, w.y, k);
    if (GB._voor([a[0], 0, a[1]], [b[0], 0, b[1]], [d[0], 0, d[1]], n)) g._idx(ia, ib, id); else g._idx(ia, id, ib);
  }
  for (const r of randen) {
    const c = chunkOp(G.lerp(r.a, r.b, .5)); if (!c) continue;
    const d = G.eenheid(G.sub(r.b, r.a)); let n = G.rechts(d);
    // normaal naar de lage kant
    if (r.links !== undefined) { if (!r.links) n = n.map(v => -v); n = n.map(v => -v); }
    else if (r.hoogDoel !== undefined) { const m = G.lerp(r.a, r.b, .5), naar = G.sub(r.punt, m); if (naar[0] * n[0] + naar[1] * n[1] < 0) n = n.map(v => -v); if (r.hoogDoel) n = n.map(v => v); }
    c.grond.laag(LAAG.effen).quad([r.a[0], r.y0, r.a[1]], [r.b[0], r.y0, r.b[1]], [r.b[0], r.y1, r.b[1]], [r.a[0], r.y1, r.a[1]], [n[0], 0, n[1]], kl('#8c867c'), kl('#b4ada2'));
  }
  for (const m of muren) {
    const c = chunkOp(G.lerp(m.a, m.b, .5)); if (!c) continue;
    // kademuur: natuursteen, onder de waterlijn nat en groen (algen), daarboven droog met een lichte deklaag
    const wl = WATER.noord, mid = wl + .45;
    c.grond.laag(LAAG.kademuur).quad([m.a[0], -2.6, m.a[1]], [m.b[0], -2.6, m.b[1]], [m.b[0], mid, m.b[1]], [m.a[0], mid, m.a[1]], [m.n[0], 0, m.n[1]], kl('#232a22'), kl('#3a3a30'));
    c.grond.laag(LAAG.kademuur).quad([m.a[0], mid, m.a[1]], [m.b[0], mid, m.b[1]], [m.b[0], m.y, m.b[1]], [m.a[0], m.y, m.a[1]], [m.n[0], 0, m.n[1]], kl('#5e4c42'), kl('#94796a'));
    // waterrand: een smalle donkere schaduwband op het water langs de muur (de kade werpt hem; leest als rand van de gracht)
    c.grond.laag(LAAG.effen).quad([m.a[0], wl + .012, m.a[1]], [m.b[0], wl + .012, m.b[1]], [m.b[0] + m.n[0] * .45, wl + .012, m.b[1] + m.n[1] * .45], [m.a[0] + m.n[0] * .45, wl + .012, m.a[1] + m.n[1] * .45], [0, 1, 0], kl('#16201f'), kl('#16201f'));
    // kaderand: natuursteen bovenop
    c.grond.laag(LAAG.effen).quad([m.a[0], m.y + .02, m.a[1]], [m.b[0], m.y + .02, m.b[1]], [m.b[0] - m.n[0] * .25, m.y + .02, m.b[1] - m.n[1] * .25], [m.a[0] - m.n[0] * .25, m.y + .02, m.a[1] - m.n[1] * .25], [0, 1, 0], kl('#d6d0c2'));
  }
  // bruggen: driehoeken van brugGB naar de chunk van hun brug (op het middelpunt van de brug)
  {
    const P = brugGB.P, I = brugGB.I;
    for (let t = 0; t < brugGB.nI; t += 3) {
      const ia = I[t], m = [(P[ia * 3] + P[I[t + 1] * 3] + P[I[t + 2] * 3]) / 3, (P[ia * 3 + 2] + P[I[t + 1] * 3 + 2] + P[I[t + 2] * 3 + 2]) / 3];
      const c = chunkOp(m); if (!c) continue;
      const g = c.grond, nb = g.nV;
      for (const j of [I[t], I[t + 1], I[t + 2]]) {
        g._ruimte(1, 0); const v = g.nV++;
        for (let q = 0; q < 3; q++) { g.P[v * 3 + q] = P[j * 3 + q]; g.Nn[v * 3 + q] = brugGB.Nn[j * 3 + q]; g.C[v * 3 + q] = brugGB.C[j * 3 + q]; }
        g.U[v * 2] = brugGB.U[j * 2]; g.U[v * 2 + 1] = brugGB.U[j * 2 + 1]; g.L[v] = brugGB.L[j]; g.K[v] = brugGB.K[j];
      }
      g._idx(nb, nb + 1, nb + 2);
    }
    for (const b of bruggen) for (const d of b.delen) raakt(Object.assign(d.p.slice(0, 3), { d }), 'brugdekT');
    for (const c of per.values()) c.brugdek = (c.brugdekT || []).map(t => t.d);
  }
  // water
  for (const [wi, w] of bron.water.entries()) {
    for (const tri of G.knip(triangulate(w.omtrek), 32)) {
      raakt(tri, 'waterTris');
      const c = chunkOp(midTri(tri)); if (!c) continue;
      const g = c.water, k = kl('#203a40'), [a, b, d] = tri, y = WATER[bron.water[wi].net] ?? WATER.noord;
      const ia = grondVert(g, a, y, k), ib = grondVert(g, b, y, k), id = grondVert(g, d, y, k);
      if (GB._voor([a[0], 0, a[1]], [b[0], 0, b[1]], [d[0], 0, d[1]], [0, 1, 0])) g._idx(ia, ib, id); else g._idx(ia, id, ib);
    }
  }
  // tuinen in de blokken
  for (const blok of bron.blokken) for (const tri of G.knip(triangulate(blok._poly), 32)) {
    raakt(tri, 'blokTris');
    const c = chunkOp(midTri(tri)); if (!c) continue;
    const g = c.grond.laag(LAAG.tuin), k = kl(TUIN.kleur), [a, b, d] = tri;
    const ia = grondVert(g, a, TUIN.y, k), ib = grondVert(g, b, TUIN.y, k), id = grondVert(g, d, TUIN.y, k);
    if (GB._voor([a[0], 0, a[1]], [b[0], 0, b[1]], [d[0], 0, d[1]], [0, 1, 0])) g._idx(ia, ib, id); else g._idx(ia, id, ib);
  }
  // panden: recept naar n, LOD1 naar m, gevel als botslijn, deuren
  let pandenTel = 0;
  for (const p of pandInfo) {
    if (p.buiten) continue;
    const c = per.get(ckey(p.cx, p.cz)); if (!c) continue;
    const mid = [p.dec.x + Math.cos(p.dec.ry) * p.dec.b / 2, p.dec.z + Math.sin(p.dec.ry) * p.dec.b / 2], vak = vakVan(c, mid[0], mid[1]);
    c.recepten[vak].push(p.dec); pandenTel++;
    // plan B (E2b): de LOD0-geometrie van het pand hier al bouwen; de worker hoeft alleen nog uit te pakken. Per vak in stukken
    // van hooguit ±12 k vertices, zodat één upload op de hoofdthread klein blijft (eigen werk per beeld ≤ 50 ms).
    const L0 = c.lod0[vak];
    if (L0.opaak.nV > 12000) { L0.stukken.push({ opaak: L0.opaak, glas: L0.glas }); L0.opaak = new GB(4, 16384); L0.glas = new GB(4, 4096); }
    pand({ opaak: L0.opaak, glas: L0.glas, proxy: null }, p.m, receptVan(p.dec), AMS);
    lod1(c.lod1[vak], p.m, { ...p.info, b: p.dec.b, diep: p.dec.diep });
    const B = [p.dec.x + Math.cos(p.dec.ry) * p.dec.b, p.dec.z + Math.sin(p.dec.ry) * p.dec.b];
    // geen eigen botslijn per gevel: de blokrand is de lijn (een koorde langs een boog laat anders splinters van stoep
    // achter de gevel waar een bot in kan raken; de gevel staat hooguit ±3-8 cm van de blokrand)
    void B;
    for (const d of p.info.deuren) c.deuren.push({ x: d.x, z: d.z, ry: d.ry });
  }
  // blokranden als lijn (achter de panden en waar geen pand staat), waterkanten, borstweringen, de rand van het gebied
  const zetLijn = (a, b, y0, y1, soort) => {
    for (const c of per.values()) {
      const x0 = Math.min(a[0], b[0]) - 2, x1 = Math.max(a[0], b[0]) + 2, z0 = Math.min(a[1], b[1]) - 2, z1 = Math.max(a[1], b[1]) + 2;
      if (x1 < c.x0 || x0 > c.x0 + CH || z1 < c.z0 || z0 > c.z0 + CH) continue;
      c.lijnen.push({ a, b, y0, y1, soort });
    }
  };
  for (const blok of bron.blokken) { const p = blok._poly; for (let i = 0; i < p.length; i++) zetLijn(p[i], p[(i + 1) % p.length], -1, 30, 1); }
  for (const [a, b] of kadeLijnen) zetLijn(a, b, -3, 2, 2);
  for (const [a, b] of brugLijnen) zetLijn(a, b, -3, 6, 3);
  const gx0 = gebied.cx[0] * CH, gx1 = (gebied.cx[1] + 1) * CH, gz0 = gebied.cz[0] * CH, gz1 = (gebied.cz[1] + 1) * CH;
  for (const [a, b] of [[[gx0, gz0], [gx1, gz0]], [[gx1, gz0], [gx1, gz1]], [[gx1, gz1], [gx0, gz1]], [[gx0, gz1], [gx0, gz0]]]) {
    // in stukken van 16 m zodat de emmers klein blijven
    const L = G.len(G.sub(b, a)), n = Math.ceil(L / 16); for (let i = 0; i < n; i++) zetLijn(G.lerp(a, b, i / n), G.lerp(a, b, (i + 1) / n), -50, 50, 4);
  }
  // props per chunk, met botsvorm en lampen
  for (const p of props) {
    const c = chunkOp([p.x, p.z]); if (!c) continue;
    c.props.push(p);
    if (BOTS[p.soort]) c.cirkels.push({ x: p.x, z: p.z, r: BOTS[p.soort], y0: -1, y1: 6 });
    if (p.licht) for (const d of per.values()) if (p.x > d.x0 - 12 && p.x < d.x0 + CH + 12 && p.z > d.z0 - 12 && p.z < d.z0 + CH + 12) d.lampen.push({ x: p.x, z: p.z, y: LICHT[p.soort].y });
    if (p.soort === 'boom-iep') { const vak = vakVan(c, p.x, p.z); boomLod1(c.lod1[vak], p.x, p.y, p.z, p.s, kl('#4d7a34')); }
  }
  // bouwhekken langs de rand van het gebied, waar wegdek tegen de rand loopt
  const hekGB = new Map();

  // ------------------------------------------------------------------ vloer-raster, ruimte, emmers, nachtkaart per chunk
  const NR = 256, CEL = 0.5;
  function rasterTri(c, tri, f) {
    const xs = tri.map(p => p[0]), zs = tri.map(p => p[1]);
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - c.x0) / CEL)), i1 = Math.min(NR - 1, Math.floor((Math.max(...xs) - c.x0) / CEL));
    const j0 = Math.max(0, Math.floor((Math.min(...zs) - c.z0) / CEL)), j1 = Math.min(NR - 1, Math.floor((Math.max(...zs) - c.z0) / CEL));
    const [a, b, d] = tri;
    const e = (p, q, x, z) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]);
    const s = e(a, b, d[0], d[1]) > 0 ? 1 : -1;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = c.x0 + (i + .5) * CEL + 3.1e-6, z = c.z0 + (j + .5) * CEL + 2.7e-6;
      if (s * e(a, b, x, z) >= 0 && s * e(b, d, x, z) >= 0 && s * e(d, a, x, z) >= 0) f(j * NR + i, x, z);
    }
  }
  const aData = new Map();
  for (const c of per.values()) {
    const cel = new Uint8Array(NR * NR), vloer = new Uint8Array(NR * NR), ruimte = new Uint8Array(NR * NR), plafond = new Uint8Array(NR * NR).fill(255);
    const vlakken = [0, 0, 0], vlakIdx = new Map();
    const vlak = (a, bx, bz) => { const k = `${a.toFixed(4)},${bx.toFixed(5)},${bz.toFixed(5)}`; if (!vlakIdx.has(k)) { if (vlakken.length / 3 >= 255) { fout(`${ckey(c.cx, c.cz)}: meer dan 255 vlakken`); return 1; } vlakIdx.set(k, vlakken.length / 3); vlakken.push(a, bx, bz); } return vlakIdx.get(k); };
    for (const tri of c.waterTris) { const v = vlak(WATER.noord, 0, 0); rasterTri(c, tri, ci => { cel[ci] = BIT.VAREN; vloer[ci] = v; }); }
    for (const tri of c.blokTris) rasterTri(c, tri, ci => { cel[ci] = 0; vloer[ci] = 0; });
    const dekking = new Uint8Array(NR * NR);
    for (const w of c.wegdek) {
      const v = vlak(w.y, 0, 0), bits = BIT.LOPEN | (w.band.soort === 'stoep' || w.band.soort === 'kade' ? BIT.STOEP : 0) | (w.band.soort === 'rijbaan' || w.band.soort === 'parkeer' ? BIT.RIJDEN : 0);
      rasterTri(c, w.tri, ci => { cel[ci] = bits; vloer[ci] = v; dekking[ci]++; });
    }
    // brugdek als extra span; plafond van het water eronder
    const extra = [];
    for (const d of c.brugdek) {
      // vlak door drie hoeken (lokale maten vanaf de chunkhoek)
      const [p0, p1, p2] = d.p, l = p => [p[0] - c.x0, p[1] - c.z0];
      const A = l(p0), B = l(p1), Cc = l(p2), y0 = d.y[0], y1 = d.y[1], y2 = d.y[2];
      const det = (B[0] - A[0]) * (Cc[1] - A[1]) - (Cc[0] - A[0]) * (B[1] - A[1]);
      const bx = ((y1 - y0) * (Cc[1] - A[1]) - (y2 - y0) * (B[1] - A[1])) / det, bz = ((B[0] - A[0]) * (y2 - y0) - (Cc[0] - A[0]) * (y1 - y0)) / det;
      const a = y0 - bx * A[0] - bz * A[1], v = vlak(a, bx, bz);
      for (const tri of [[d.p[0], d.p[1], d.p[2]], [d.p[0], d.p[2], d.p[3]]]) rasterTri(c, tri, (ci, x, z) => {
        if (cel[ci] & BIT.LOPEN) return;   // bruggenhoofd op de kade: daar is de kade de vloer
        if (extra.some(e => e.ci === ci)) return;
        const h = a + bx * (x - c.x0) + bz * (z - c.z0);
        extra.push({ ci, bits: BIT.LOPEN | BIT.RIJDEN, v }); cel[ci] |= BIT.MEER; plafond[ci] = Math.min(254, Math.round((h - WATER.noord) * 10));
      });
    }
    extra.sort((p, q) => p.ci - q.ci);
    // ruimte: afstand tot de dichtstbijzijnde lijn (alleen voor loopbare cellen, de rest 0)
    const lijnArr = new Float32Array(c.lijnen.length * 4), lijnY = new Int16Array(c.lijnen.length * 2);
    c.lijnen.forEach((l, i) => { lijnArr.set([l.a[0], l.a[1], l.b[0], l.b[1]], i * 4); lijnY[i * 2] = Math.round(l.y0 * 100); lijnY[i * 2 + 1] = Math.round(Math.min(l.y1, 300) * 100); });
    const cirk = new Float32Array(c.cirkels.length * 3), cirkY = new Int16Array(c.cirkels.length * 2);
    c.cirkels.forEach((q, i) => { cirk.set([q.x, q.z, q.r], i * 3); cirkY[i * 2] = q.y0 * 100; cirkY[i * 2 + 1] = q.y1 * 100; });
    // emmers 32 × 32 van 4 m
    const NE = 32, emL = Array.from({ length: NE * NE }, () => []);
    const voeg = (x0, z0, x1, z1, id) => { for (let j = Math.max(0, Math.floor((z0 - c.z0) / 4)); j <= Math.min(NE - 1, Math.floor((z1 - c.z0) / 4)); j++) for (let i = Math.max(0, Math.floor((x0 - c.x0) / 4)); i <= Math.min(NE - 1, Math.floor((x1 - c.x0) / 4)); i++) emL[j * NE + i].push(id); };
    c.lijnen.forEach((l, i) => voeg(Math.min(l.a[0], l.b[0]) - .5, Math.min(l.a[1], l.b[1]) - .5, Math.max(l.a[0], l.b[0]) + .5, Math.max(l.a[1], l.b[1]) + .5, i));
    c.cirkels.forEach((q, i) => voeg(q.x - q.r - .5, q.z - q.r - .5, q.x + q.r + .5, q.z + q.r + .5, c.lijnen.length + i));
    const emOff = new Uint32Array(NE * NE + 1); let tot = 0; emL.forEach((l, i) => { emOff[i] = tot; tot += l.length; }); emOff[NE * NE] = tot;
    const emIdx = new Uint16Array(tot); let q = 0; for (const l of emL) for (const id of l) emIdx[q++] = id;
    // ruimte per loopbare cel
    for (let ci = 0; ci < NR * NR; ci++) {
      if (!(cel[ci] & BIT.LOPEN) && !(cel[ci] & BIT.MEER)) continue;
      const x = c.x0 + ((ci % NR) + .5) * CEL, z = c.z0 + (Math.floor(ci / NR) + .5) * CEL;
      const b = Math.floor((z - c.z0) / 4) * NE + Math.floor((x - c.x0) / 4);
      let m = 25.5;
      // eigen emmer en de buren (lijnen ≤ 6 m)
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const bi = (b % NE) + di, bj = Math.floor(b / NE) + dj; if (bi < 0 || bj < 0 || bi >= NE || bj >= NE) continue;
        const bb = bj * NE + bi;
        for (let k = emOff[bb]; k < emOff[bb + 1]; k++) {
          const id = emIdx[k];
          if (id < c.lijnen.length) { const j = id * 4; m = Math.min(m, G.afstandSeg([x, z], [lijnArr[j], lijnArr[j + 1]], [lijnArr[j + 2], lijnArr[j + 3]]).d); }
          else { const j = (id - c.lijnen.length) * 3; m = Math.min(m, Math.max(0, Math.hypot(x - cirk[j], z - cirk[j + 1]) - cirk[j + 2])); }
        }
      }
      ruimte[ci] = Math.min(255, Math.round(m * 10));
    }
    const ecel = new Uint16Array(extra.length), ebits = new Uint8Array(extra.length), evloer = new Uint8Array(extra.length), eruimte = new Uint8Array(extra.length), eplafond = new Uint8Array(extra.length).fill(255);
    extra.forEach((e, i) => { ecel[i] = e.ci; ebits[i] = e.bits; evloer[i] = e.v; eruimte[i] = 25; });
    aData.set(ckey(c.cx, c.cz), { cx: c.cx, cz: c.cz, x0: c.x0, z0: c.z0, cel, vloer, ruimte, plafond, vlakken: new Float32Array(vlakken), ecel, ebits, evloer, eruimte, eplafond,
      lijnen: lijnArr, lijnY, cirkels: cirk, cirkelY: cirkY, emOff, emIdx, dekking });
    // nachtkaart 256² RGBA8: lantaarns (Ams 2700 K #ffb86a), val-af 1/(1 + (r/3)²) tot 9 m
    const nacht = new Uint8Array(NR * NR * 4), lamp = [1.0, 0.48, 0.15];
    for (const L of c.lampen) {
      // E2b: iets ruimer (tot 11 m, val-af op 3,6 m) zodat de stoep tussen twee lantaarns niet in het zwart valt
      const i0 = Math.max(0, Math.floor((L.x - 11 - c.x0) / CEL)), i1 = Math.min(NR - 1, Math.floor((L.x + 11 - c.x0) / CEL));
      const j0 = Math.max(0, Math.floor((L.z - 11 - c.z0) / CEL)), j1 = Math.min(NR - 1, Math.floor((L.z + 11 - c.z0) / CEL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const r = Math.hypot(c.x0 + (i + .5) * CEL - L.x, c.z0 + (j + .5) * CEL - L.z); if (r > 11) continue;
        const f = 1 / (1 + (r / 3.6) ** 2) * (1 - Math.max(0, Math.min(1, (r - 7) / 4)) ** 2), o = (j * NR + i) * 4;
        for (let k = 0; k < 3; k++) nacht[o + k] = Math.min(255, nacht[o + k] + Math.round(f * lamp[k] * 200));
        nacht[o + 3] = Math.min(255, nacht[o + 3] + Math.round(f * 255));
      }
    }
    c.nacht = nacht;
  }
  void hekGB;

  // ------------------------------------------------------------------ v: buiten het gebied (silhouetten, grond, water) en een bodem
  const vGB = new Map();
  const vgb = (x, z) => { const k = `s_${String(Math.floor(x / 512)).padStart(2, '0')}_${String(Math.floor(z / 512)).padStart(2, '0')}`; if (!vGB.has(k)) vGB.set(k, { k, sx: Math.floor(x / 512), sz: Math.floor(z / 512), gb: new GB(4, 4096) }); return vGB.get(k).gb; };
  // LOD2 per chunk: water op zijn peil en een grondvlak op −1,5 m (straten zie je op deze afstand alleen als donkere naad);
  // ook binnen het gebied, want daar valt v in waar `m` nog niet of niet meer geladen is (nooit een gat, 04 §3.5)
  for (const w of bron.water) for (const tri of G.knip(triangulate(w.omtrek), 40)) { const m = midTri(tri); const g = vgb(...m).laag(LAAG.effen); const [a, b, d] = tri, k = kl('#2a4a54'); const ia = grondVert(g, a, -1.4, k), ib = grondVert(g, b, -1.4, k), id = grondVert(g, d, -1.4, k); if (GB._voor([a[0], 0, a[1]], [b[0], 0, b[1]], [d[0], 0, d[1]], [0, 1, 0])) g._idx(ia, ib, id); else g._idx(ia, id, ib); }
  for (let cz = 0; cz < 6; cz++) for (let cx = 1; cx < 9; cx++) {
    const x0 = cx * CH, z0 = cz * CH; if (x0 + CH < 140 || x0 > 1060 || z0 + CH < 96 || z0 > 660) continue;
    vgb(x0 + 64, z0 + 64).laag(LAAG.klinker).quad([x0, -1.5, z0], [x0 + CH, -1.5, z0], [x0 + CH, -1.5, z0 + CH], [x0, -1.5, z0 + CH], [0, 1, 0], kl('#6e665e'));
  }
  for (const blok of bron.blokken) {
    const p = blok._poly, mid = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);
    const rr = zaad(blok.zaad), h = 13 + rr() * 5, g = vgb(...mid), wand = kl(rr.kies(AMS.baksteen)).clone().multiplyScalar(.85), dak = kl('#4a4a50');
    g.laag(LAAG.dak).grondvlak(p, h, dak);
    g.laag(LAAG.gevel1);
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], d = G.eenheid(G.sub(b, a)), n = [d[1], -d[0]]; const L = G.len(G.sub(b, a)); const ia = g.vert(a[0], 0, a[1], [n[0], 0, n[1]], wand, [0, 0]), ib = g.vert(b[0], 0, b[1], [n[0], 0, n[1]], wand, [L / 2.2, 0]), ic = g.vert(b[0], h, b[1], [n[0], 0, n[1]], wand, [L / 2.2, 1 + (h - 3.75) / 3]), id = g.vert(a[0], h, a[1], [n[0], 0, n[1]], wand, [0, 1 + (h - 3.75) / 3]); g._idx(ia, ib, ic); g._idx(ia, ic, id); }
  }
  // bodem onder alles (gaten tussen de schets en de horizon)
  { const g = vgb(0, 0).laag(LAAG.effen), k = kl('#5a564e'); g.quad([-200, -2.2, -200], [2300, -2.2, -200], [2300, -2.2, 1800], [-200, -2.2, 1800], [0, 1, 0], k); }

  // ------------------------------------------------------------------ controle
  const { controleer } = require('./controleer.js');
  const wereld = { bron, ketens, pleinen, per, aData, alleWegdek, bruggen, pandInfo, props, gebied, start: bron.start, ckey, inGebied, BIT, waterPolys };
  const rapport = await controleer(wereld, { G, dwaal: opties.dwaal !== false, dwaalBots: opties.dwaalBots, dwaalStappen: opties.dwaalStappen });
  fouten.push(...rapport.fouten); waarsch.push(...rapport.waarsch);

  // ------------------------------------------------------------------ bestanden
  const stats = { panden: pandenTel, props: props.length, chunks: {}, ms: 0 };
  const uitvoer = [];   // { pad, bytes(gzip) }
  // ingepakt formaat (formaat.js pak): scheelt ±80% na gzip; meshes met meer dan 65.535 vertices blijven gewoon
  const pk = m => m.buffers[6] instanceof Uint32Array ? m : F.pak(m);
  const gz = u8 => zlib.gzipSync(Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength), { level: 9 });
  for (const c of per.values()) {
    const k = ckey(c.cx, c.cz), md = [c.x0 + 64, 0, c.z0 + 64], vakMid = v => [c.x0 + 32 + (v & 1) * 64, 0, c.z0 + 32 + (v >> 1) * 64];
    // n: recepten per vak, props
    const bn = F.maakBundel();
    const vakken = c.recepten.map((lijst, v) => { const dv = new DataView(new ArrayBuffer(lijst.length * 32)); lijst.forEach((r, i) => F.schrijfRecept(dv, i * 32, r, [md[0], md[2]])); return { vak: v, n: lijst.length, recepten: bn.buf(new Uint8Array(dv.buffer)), midden: vakMid(v) }; });
    const pdv = new DataView(new ArrayBuffer(c.props.length * 12)); c.props.forEach((p, i) => F.schrijfInstance(pdv, i * 12, { ...p, soort: SOORTEN.indexOf(p.soort) }, [md[0], md[2]]));
    const delen = [];
    for (let v = 0; v < 4; v++) {
      const L0 = c.lod0[v];
      for (const st of [...L0.stukken, { opaak: L0.opaak, glas: L0.glas }]) for (const prog of ['opaak', 'glas']) if (st[prog].nV) delen.push(bn.mesh(pk(F.meshUitGB(st[prog], vakMid(v), { prog, vak: v, lod: 0 }))));
    }
    const nKop = { v: 3, soort: 'n', cx: c.cx, cz: c.cz, kader: [c.x0, c.z0, c.x0 + CH, c.z0 + CH], midden: md, vakken, delen, props: { off: bn.buf(new Uint8Array(pdv.buffer)), n: c.props.length } };
    const nBin = F.schrijf(nKop, bn.buffers);
    // m: grond, water, LOD1 per vak, nachtkaart
    const bm = F.maakBundel();
    const lodTris = c.lod1.reduce((s, g) => s + g.driehoeken, 0);
    const mKop = { v: 2, soort: 'm', cx: c.cx, cz: c.cz, kader: [c.x0, c.z0, c.x0 + CH, c.z0 + CH], midden: md,
      grond: bm.mesh(pk(F.meshUitGB(c.grond, md, { prog: 'opaak' }))), water: bm.mesh(pk(F.meshUitGB(c.water, md, { prog: 'water' }))),
      lod1: c.lod1.map((g, v) => bm.mesh(pk(F.meshUitGB(g, vakMid(v), { prog: 'opaak', vak: v })))), nacht: bm.buf(c.nacht), tris: { grond: c.grond.driehoeken, lod1: lodTris } };
    const mBin = F.schrijf(mKop, bm.buffers);
    // a: vloer en botsing
    const a = aData.get(k), ba = F.maakBundel(), velden = ['cel', 'vloer', 'ruimte', 'plafond', 'vlakken', 'ecel', 'ebits', 'evloer', 'eruimte', 'eplafond', 'lijnen', 'lijnY', 'cirkels', 'cirkelY', 'emOff', 'emIdx'];
    const aKop = { v: 2, soort: 'a', cx: c.cx, cz: c.cz, x0: c.x0, z0: c.z0, velden: Object.fromEntries(velden.map(v => [v, ba.buf(a[v])])) };
    const aBin = F.schrijf(aKop, ba.buffers);
    for (const [s, bin] of [['n', nBin], ['m', mBin], ['a', aBin]]) uitvoer.push({ pad: `${s}/${k}.bin`, data: gz(bin), ruw: bin.length });
    // budgetten (04 §3.5): LOD0 per vak ≤ 25 k (wordt pas in de worker gebouwd: hier geteld via het tijdelijke pand), LOD1 ≤ 6 k per chunk
    let lod0 = [0, 0, 0, 0]; for (const p of pandInfo) if (!p.buiten && p.cx === c.cx && p.cz === c.cz) { const mid = [p.dec.x + Math.cos(p.dec.ry) * p.dec.b / 2, p.dec.z + Math.sin(p.dec.ry) * p.dec.b / 2]; lod0[vakVan(c, ...mid)] += p.info.driehoeken; }
    stats.chunks[k] = { panden: c.recepten.reduce((s, l) => s + l.length, 0), props: c.props.length, lod0, lod1: lodTris, grond: c.grond.driehoeken, water: c.water.driehoeken, lijnen: c.lijnen.length, cirkels: c.cirkels.length };
    if (Math.max(...lod0) > 25000) fout(`${k}: LOD0 ${Math.max(...lod0)} driehoeken in één vak (max 25 k)`);
    if (lodTris > 6000) waarsch.push(`${k}: LOD1 ${lodTris} driehoeken (budget 6 k per chunk; grond niet meegeteld)`);
  }
  for (const s of vGB.values()) {
    const bv = F.maakBundel(), md = [s.sx * 512 + 256, 0, s.sz * 512 + 256];
    // posities ±160 m: een superchunk is 512 m, dus in stukken per chunk van 128 m (de bodem als eigen stuk)
    const kop = { v: 2, soort: 'v', sx: s.sx, sz: s.sz, mesh: [] };
    const stukken = new Map(), P = s.gb.P, I = s.gb.I;
    for (let t = 0; t < s.gb.nI; t += 3) {
      const ia = I[t], mx = (P[ia * 3] + P[I[t + 1] * 3] + P[I[t + 2] * 3]) / 3, mz = (P[ia * 3 + 2] + P[I[t + 1] * 3 + 2] + P[I[t + 2] * 3 + 2]) / 3;
      const big = Math.abs(P[ia * 3]) > 1000 || Math.abs(P[ia * 3] - mx) > 150;
      const key = big ? 'bodem' : `${Math.floor(mx / CH)}_${Math.floor(mz / CH)}`;
      if (!stukken.has(key)) stukken.set(key, { gb: new GB(4, 1024), mid: big ? [1024, 0, 768] : [Math.floor(mx / CH) * CH + 64, 0, Math.floor(mz / CH) * CH + 64], big });
      const g = stukken.get(key).gb, nb = g.nV;
      for (const j of [I[t], I[t + 1], I[t + 2]]) { g._ruimte(1, 0); const v = g.nV++; for (let q = 0; q < 3; q++) { g.P[v * 3 + q] = P[j * 3 + q]; g.Nn[v * 3 + q] = s.gb.Nn[j * 3 + q]; g.C[v * 3 + q] = s.gb.C[j * 3 + q]; } g.U[v * 2] = s.gb.U[j * 2]; g.U[v * 2 + 1] = s.gb.U[j * 2 + 1]; g.L[v] = s.gb.L[j]; g.K[v] = 0; }
      g._idx(nb, nb + 1, nb + 2);
    }
    for (const [key, st] of stukken) {
      if (st.big) { // de bodem past niet in ±160 m: schaal via een grotere 'midden' gaat niet, dus als losse Float32-mesh in de kop
        kop.bodem = { p: Array.from(st.gb.P.subarray(0, st.gb.nV * 3)), i: Array.from(st.gb.I.subarray(0, st.gb.nI)) }; continue;
      }
      kop.mesh.push(bv.mesh(pk(F.meshUitGB(st.gb, st.mid, { prog: 'opaak', stuk: key }))));
    }
    uitvoer.push({ pad: `v/${s.k}.bin`, data: gz(F.schrijf(kop, bv.buffers)), ruw: 0 });
  }

  // kaart-256.png: de hele kaart op 8 m per pixel (256 × 192)
  const png = maakPng(256, 192, (px, pz) => {
    const p = [px * 8 + 4, pz * 8 + 4];
    if (waterPolys.some(w => G.binnen(p, w))) return [127, 169, 201];
    if (bron.blokken.some(b => G.binnen(p, b._poly))) return [185, 120, 90];
    if (bron.pleinen.some(b => G.binnen(p, b.omtrek))) return [216, 207, 192];
    if (p[0] > 140 && p[0] < 1060 && p[1] > 96 && p[1] < 660) return [200, 196, 188];
    return [234, 223, 203];
  });
  uitvoer.push({ pad: 'kaart-256.png', data: png, ruw: png.length, los: true });

  const hash = crypto.createHash('sha256');
  for (const u of uitvoer) hash.update(u.pad).update(u.data);
  const bouwhash = hash.digest('hex').slice(0, 12);
  const kaartJson = {
    v: 2, deel: bron.deel, hash: bouwhash, gebouwd: new Date().toISOString().slice(0, 10), gebied, chunk: CH, start: bron.start,
    bestanden: Object.fromEntries(uitvoer.filter(u => !u.los).map(u => [u.pad, u.data.length])),
    plekken: bron.plekken, deuren: [...per.values()].reduce((s, c) => s + c.deuren.length, 0),
    props: SOORTEN, stats: { panden: stats.panden, props: stats.props, bruggen: bruggen.length },
  };
  stats.ms = Date.now() - t0;
  const res = { fouten, waarsch, stats, rapport, bouwhash, kaartJson, uitvoer, wereld, aData };
  if (opties.schrijf === false || fouten.length) return res;
  const uitMap = opties.uit || path.join(WORTEL, 'public', 'stad2', 'chunks');
  fs.mkdirSync(uitMap, { recursive: true });
  for (const d of fs.readdirSync(uitMap)) if (/^[0-9a-f]{12}$/.test(d) && d !== bouwhash) fs.rmSync(path.join(uitMap, d), { recursive: true, force: true });
  for (const u of uitvoer) { const p = u.los ? path.join(uitMap, u.pad) : path.join(uitMap, bouwhash, u.pad); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, u.data); }
  fs.writeFileSync(path.join(uitMap, 'kaart.json'), JSON.stringify(kaartJson, null, 1));
  fs.writeFileSync(path.join(uitMap, 'bron.sha256'), crypto.createHash('sha256').update(bronTekst).update(String(fs.statSync(__filename).mtimeMs)).digest('hex'));
  return res;
}

// kleine PNG-schrijver (RGB, zonder filter)
function maakPng(w, h, kleurVan) {
  const rauw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { rauw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const c = kleurVan(x, y), o = y * (w * 3 + 1) + 1 + x * 3; rauw[o] = c[0]; rauw[o + 1] = c[1]; rauw[o + 2] = c[2]; } }
  const crcTab = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTab.push(c >>> 0); }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcTab[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const stuk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), stuk('IHDR', ihdr), stuk('IDAT', zlib.deflateSync(rauw)), stuk('IEND', Buffer.alloc(0))]);
}

module.exports = { bouw };
if (require.main === module) {
  const arg = process.argv.slice(2), opt = {};
  for (let i = 0; i < arg.length; i++) { if (arg[i] === '--bron') opt.bron = arg[++i]; else if (arg[i] === '--uit') opt.uit = arg[++i]; else if (arg[i] === '--geen-dwaal') opt.dwaal = false; }
  bouw(opt).then(r => {
    for (const w of r.waarsch) console.log('waarschuwing:', w);
    for (const f of r.fouten) console.error('FOUT:', f);
    console.log(JSON.stringify(r.rapport.samenvatting));
    const n = r.uitvoer.reduce((s, u) => s + u.data.length, 0);
    console.log(`${r.fouten.length ? 'NIET geschreven' : 'geschreven'}: hash ${r.bouwhash}, ${r.uitvoer.length} bestanden, ${(n / 1024).toFixed(0)} kB gzip, ${r.stats.panden} panden, ${r.stats.props} props, ${r.stats.ms} ms`);
    process.exit(r.fouten.length ? 1 : 0);
  }).catch(e => { console.error(e); process.exit(1); });
}
