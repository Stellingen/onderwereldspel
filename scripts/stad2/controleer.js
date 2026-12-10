'use strict';
// Kaartregels (04 §3.7) voor wat het bouwscript maakt. Wordt door bouw.js aangeroepen; een fout = geen uitvoer.
// Wat E2 toetst:
//   - knoophoek ≥ 60°, knoopafstand ≥ 12 m, elke knoop met 3+ armen heeft een doorgaande weg of een plein
//   - gatentest wegdek: elke cel van 0,25 m binnen de ideale wegstrook (afstand tot de as ≤ halve breedte, of in een plein)
//     ligt in precies één driehoek, en geen cel daarbuiten ligt in wegdek (rand van 0,15 m overgeslagen)
//   - bereikbaarheid: elke loopbare span (ook het brugdek) is te bereiken vanaf de start (geen eilanden)
//   - elke deur staat op een loopbare cel met ruimte ≥ 0,5 m (afgerond op 0,1 m)
//   - harde gevelregel: twee buren nooit met dezelfde bekroning
//   - doorvaart onder elke grachtbrug ≥ 2,0 m
//   - dwaalbots (dwaal.js): N per chunk, M stappen; fout bij overlap > 5 cm met een lijn, een stap zonder span of 3 s vast
// Niet in E2 (staat in het eindverslag): dichtheidsnorm per kern, zichtlijn naar de bakens, stroken en eenrichting.
async function controleer(w, { G, dwaal = true, dwaalBots = 200, dwaalStappen = 20000 } = {}) {
  const fouten = [], waarsch = [], samenvatting = {};
  const { bron, ketens, pleinen, per, aData, alleWegdek, pandInfo, gebied, BIT } = w;
  const K = new Map(bron.knopen.map(k => [k.id, k])), V = new Map(bron.vakken.map(v => [v.id, v]));

  // ---- knopen
  {
    const armen = new Map(bron.knopen.map(k => [k.id, []]));
    for (const v of bron.vakken) {
      const l = v.lijn, a = G.eenheid(G.sub(l[1], l[0])), b = G.eenheid(G.sub(l[l.length - 2], l[l.length - 1]));
      armen.get(v.van).push(a); armen.get(v.naar).push(b);
      const L = G.lengte(l); if (L < 12 - 1e-6) fouten.push(`knoopafstand ${L.toFixed(1)} m < 12 m op ${v.id}`);
    }
    let minHoek = 180;
    for (const [id, l] of armen) {
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
        const h = Math.acos(Math.max(-1, Math.min(1, l[i][0] * l[j][0] + l[i][1] * l[j][1]))) * 180 / Math.PI;
        minHoek = Math.min(minHoek, h); if (h < 60 - 1e-6) fouten.push(`knoophoek ${h.toFixed(1)}° < 60° bij ${id}`);
      }
      const k = K.get(id); if (l.length >= 3 && !k.door && !k.plein) fouten.push(`knoop ${id} met ${l.length} armen zonder doorgaande weg of plein`);
    }
    samenvatting.knopen = bron.knopen.length; samenvatting.minKnoophoek = +minHoek.toFixed(1);
  }
  void V;

  // ---- gatentest wegdek (0,25 m) over het hele gebied
  {
    const C = 0.25, x0 = gebied.cx[0] * 128, z0 = gebied.cz[0] * 128, nx = (gebied.cx[1] - gebied.cx[0] + 1) * 128 / C, nz = (gebied.cz[1] - gebied.cz[0] + 1) * 128 / C;
    const tel = new Uint8Array(nx * nz), ideaal = new Uint8Array(nx * nz);   // 1 = binnen, 2 = rand
    const raster = (tri, f) => {
      const xs = tri.map(p => p[0]), zs = tri.map(p => p[1]);
      const i0 = Math.max(0, Math.floor((Math.min(...xs) - x0) / C)), i1 = Math.min(nx - 1, Math.floor((Math.max(...xs) - x0) / C));
      const j0 = Math.max(0, Math.floor((Math.min(...zs) - z0) / C)), j1 = Math.min(nz - 1, Math.floor((Math.max(...zs) - z0) / C));
      const [a, b, d] = tri, e = (p, q, x, z) => (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]), s = e(a, b, d[0], d[1]) > 0 ? 1 : -1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        // een klein scheef verschoven monsterpunt: nooit precies op een rand (anders telt een cel op de naad voor geen van beide)
        const x = x0 + (i + .5) * C + 3.1e-6, z = z0 + (j + .5) * C + 2.7e-6;
        if (s * e(a, b, x, z) > 0 && s * e(b, d, x, z) > 0 && s * e(d, a, x, z) > 0) f(j * nx + i);
      }
    };
    for (const wd of alleWegdek) raster(wd.tri, i => { if (tel[i] < 255) tel[i]++; });
    const TOL = 0.15;
    for (const kt of ketens) {
      if (kt.brug) continue;
      const p = kt.pts, hw = kt.W / 2;
      for (let s = 1; s < p.length; s++) {
        const a = p[s - 1], b = p[s];
        const ex = kt.W + 1, i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - ex - x0) / C)), i1 = Math.min(nx - 1, Math.floor((Math.max(a[0], b[0]) + ex - x0) / C));
        const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - ex - z0) / C)), j1 = Math.min(nz - 1, Math.floor((Math.max(a[1], b[1]) + ex - z0) / C));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const q = [x0 + (i + .5) * C, z0 + (j + .5) * C];
          const d = G.sub(b, a), l2 = d[0] * d[0] + d[1] * d[1], tr = ((q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]) / l2;
          // een geknipte arm loopt door tot de rand van wat hij raakt: daar geldt de strook ook achter de knoop (schuine aansluiting)
          const L = Math.sqrt(l2), terugB = kt.knip.begin ? kt.W / L : 0, terugE = kt.knip.eind ? kt.W / L : 0;
          if ((s === 1 && tr < -terugB) || (s === p.length - 1 && tr > 1 + terugE)) { if ((s === 1 && tr > -TOL / Math.sqrt(l2)) || (s === p.length - 1 && tr < 1 + TOL / Math.sqrt(l2))) { if (!ideaal[j * nx + i]) ideaal[j * nx + i] = 2; } continue; }
          const t = (s === 1 && tr < 0) || (s === p.length - 1 && tr > 1) ? tr : Math.max(0, Math.min(1, tr)), dist = Math.hypot(q[0] - a[0] - d[0] * t, q[1] - a[1] - d[1] * t), k = j * nx + i;
          const achter = (s === 1 && tr < 0) || (s === p.length - 1 && tr > 1);   // achter de knoop van een geknipte arm: niet toetsen
          if (dist < hw - TOL && !achter) ideaal[k] = 1; else if (dist <= hw + TOL && ideaal[k] !== 1) ideaal[k] = 2;
        }
      }
    }
    for (const pl of pleinen.values()) {
      const o = pl.omtrek, xs = o.map(p => p[0]), zs = o.map(p => p[1]);
      for (let j = Math.max(0, Math.floor((Math.min(...zs) - 1 - z0) / C)); j <= Math.min(nz - 1, Math.floor((Math.max(...zs) + 1 - z0) / C)); j++)
        for (let i = Math.max(0, Math.floor((Math.min(...xs) - 1 - x0) / C)); i <= Math.min(nx - 1, Math.floor((Math.max(...xs) + 1 - x0) / C)); i++) {
          const q = [x0 + (i + .5) * C, z0 + (j + .5) * C], k = j * nx + i;
          let m = 1e9; for (let e = 0; e < o.length; e++) m = Math.min(m, G.afstandSeg(q, o[e], o[(e + 1) % o.length]).d);
          if (G.binnen(q, o) && m > TOL) ideaal[k] = 1; else if (m <= TOL && ideaal[k] !== 1) ideaal[k] = 2;
        }
    }
    let gaten = 0, dubbel = 0, buiten = 0, cellen = 0, eerste = [];
    for (let k = 0; k < tel.length; k++) {
      if (tel[k] > 1) { dubbel++; if (eerste.length < 25) eerste.push(['dubbel', x0 + (k % nx + .5) * C, z0 + (Math.floor(k / nx) + .5) * C]); }
      if (ideaal[k] === 1) { cellen++; if (tel[k] === 0) { gaten++; if (eerste.length < 25) eerste.push(['gat', x0 + (k % nx + .5) * C, z0 + (Math.floor(k / nx) + .5) * C]); } }
      else if (ideaal[k] === 0 && tel[k] > 0) { buiten++; if (eerste.length < 25) eerste.push(['buiten', x0 + (k % nx + .5) * C, z0 + (Math.floor(k / nx) + .5) * C]); }
    }
    samenvatting.gatentest = { cellen, gaten, dubbel, buiten };
    if (gaten || dubbel || buiten) fouten.push(`gatentest wegdek: ${gaten} gaten, ${dubbel} dubbel, ${buiten} buiten de strook (eerste: ${JSON.stringify(eerste.map(e => [e[0], +e[1].toFixed(2), +e[2].toFixed(2)]))})`);
  }

  // ---- bereikbaarheid over alle spans
  const { pathToFileURL } = require('node:url'), path = require('node:path');
  const SRC = path.join(__dirname, '..', '..', 'public', 'stad2', 'src');
  const { maakVloer, sleutel } = await import(pathToFileURL(path.join(SRC, 'wereld', 'vloer.js')).href);
  const { maakBotsing } = await import(pathToFileURL(path.join(SRC, 'wereld', 'botsing.js')).href);
  const vloer = maakVloer(); for (const a of aData.values()) vloer.zet(sleutel(a.cx, a.cz), a);
  {
    const CE = 0.5, x0 = gebied.cx[0] * 128, z0 = gebied.cz[0] * 128, nx = (gebied.cx[1] - gebied.cx[0] + 1) * 256, nz = (gebied.cz[1] - gebied.cz[0] + 1) * 256;
    const H = [new Float32Array(nx * nz).fill(NaN), new Float32Array(nx * nz).fill(NaN)];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const sp = vloer.spans(x0 + (i + .5) * CE, z0 + (j + .5) * CE).filter(s => s.bits & BIT.LOPEN);
      sp.slice(0, 2).forEach((s, q) => { H[q][j * nx + i] = s.y; });
    }
    const bezocht = [new Uint8Array(nx * nz), new Uint8Array(nx * nz)], rij = new Int32Array(nx * nz * 2 + 8);
    const si = Math.floor((w.start.x - x0) / CE), sj = Math.floor((w.start.z - z0) / CE);
    let kop = 0, staart = 0, n = 0;
    if (!Number.isNaN(H[0][sj * nx + si])) { bezocht[0][sj * nx + si] = 1; rij[staart++] = (sj * nx + si) * 2; } else fouten.push('de start ligt niet op een loopbare span');
    while (kop < staart) {
      const c = rij[kop++], k = c >> 1, q = c & 1, h = H[q][k], i = k % nx, j = (k - i) / nx; n++;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
        const kk = jj * nx + ii;
        for (let qq = 0; qq < 2; qq++) { const hh = H[qq][kk]; if (!Number.isNaN(hh) && !bezocht[qq][kk] && Math.abs(hh - h) <= 0.36) { bezocht[qq][kk] = 1; rij[staart++] = kk * 2 + qq; } }
      }
    }
    let los = 0, totaal = 0, eerste = [];
    for (let q = 0; q < 2; q++) for (let k = 0; k < nx * nz; k++) if (!Number.isNaN(H[q][k])) { totaal++; if (!bezocht[q][k]) { los++; if (eerste.length < 4 || (k % 977 === 0 && eerste.length < 40)) eerste.push([+(x0 + (k % nx + .5) * CE).toFixed(1), +(z0 + (Math.floor(k / nx) + .5) * CE).toFixed(1), q]); } }
    samenvatting.bereik = { loopbaar: totaal, bereikt: n, los };
    if (los) fouten.push(`${los} loopbare cellen (van ${totaal}) niet bereikbaar vanaf de start, bijvoorbeeld ${JSON.stringify(eerste)}`);
  }

  // ---- deuren, gevelregel, doorvaart
  {
    let slecht = 0, n = 0;
    const bd = maakBotsing({ vloer }); for (const a of aData.values()) bd.zetChunk(sleutel(a.cx, a.cz), { ...a });
    for (const c of per.values()) for (const d of c.deuren) {
      if (d.x < gebied.cx[0] * 128 || d.x >= (gebied.cx[1] + 1) * 128 || d.z < gebied.cz[0] * 128 || d.z >= (gebied.cz[1] + 1) * 128) continue;   // deur net buiten het gebied
      n++; const s = vloer.span(d.x, d.z, 0.12, 0.5), ruimte = bd.afstand(d.x, d.z, 0, 1.8);
      if (!s || ruimte < 0.45) { slecht++; if (slecht <= 3) waarsch.push(`deur op (${d.x.toFixed(1)}, ${d.z.toFixed(1)}) ${s ? 'ruimte ' + ruimte.toFixed(2) + ' m' : 'zonder vloer'}`); }
    }
    samenvatting.deuren = { n, slecht };
    if (slecht) fouten.push(`${slecht} van ${n} deuren niet op een loopbare plek met ruimte ≥ 0,5 m`);
    let zelfde = 0; const binnen = pandInfo.filter(p => !p.buiten);
    for (let i = 1; i < binnen.length; i++) if (binnen[i].blok === binnen[i - 1].blok && binnen[i].dec.bekroning === binnen[i - 1].dec.bekroning && binnen[i].info.kleuren.wand.equals(binnen[i - 1].info.kleuren.wand)) zelfde++;
    samenvatting.burenGelijk = zelfde;
    if (zelfde) fouten.push(`${zelfde} keer twee buren met dezelfde bekroning én kleur`);
    for (const kt of ketens) if (kt.brug) { const door = kt.prof.dek - 0.45 - (-1.4); if (door < 2.0) fouten.push(`doorvaart ${door.toFixed(2)} m onder ${kt.naam}`); }
  }

  // ---- dwaalbots
  if (dwaal) {
    const bots = maakBotsing({ vloer });
    for (const a of aData.values()) bots.zetChunk(sleutel(a.cx, a.cz), { ...a, _stempel: null });
    const r = require('./dwaal.js').dwaal({ vloer, bots, aData, BIT, perChunk: dwaalBots, stappen: dwaalStappen });
    samenvatting.dwaal = r;
    if (r.fouten) fouten.push(`dwaalbots: ${r.fouten} fouten (${JSON.stringify(r.voorbeelden)})`);
  }
  return { fouten, waarsch, samenvatting };
}
module.exports = { controleer };
