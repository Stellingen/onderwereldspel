'use strict';
// Dwaalbots (04 §3.7): per chunk N bots die met wisselende richting en snelheid (lopen tot rennen) rondlopen met dezelfde
// botsing en vloer als de speler (wereld/botsing.js, wereld/vloer.js). Fout bij:
//   - overlap: na een stap dichter dan r − 5 cm bij een lijn of cirkel binnen de eigen hoogte
//   - stap zonder span: geen loopbare vloer binnen staphoogte onder de bot
//   - vast: 3 s lang minder dan 10% van de bedoelde verplaatsing, ook na draaien
// Standaard 200 bots × 20.000 stappen per chunk (04); de eenheidstest draait er minder (zie tests/eenheid/stad2-e2-bouw).
function dwaal({ vloer, bots, aData, BIT, perChunk = 200, stappen = 20000, dt = 1 / 30, zaad = 1 }) {
  let s = zaad >>> 0; const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const uit = { bots: 0, stappen: 0, overlap: 0, zonderSpan: 0, vast: 0, fouten: 0, voorbeelden: [], ms: 0 };
  const t0 = Date.now();
  for (const a of aData.values()) {
    // startcellen: loopbaar met ruimte ≥ 0,4 m
    const goed = []; for (let c = 0; c < a.cel.length; c++) if ((a.cel[c] & BIT.LOPEN) && a.ruimte[c] >= 4) goed.push(c);
    if (!goed.length) continue;
    for (let b = 0; b < perChunk; b++) {
      const c = goed[Math.floor(r() * goed.length)], x = a.x0 + (c % 256 + .5) * .5, z = a.z0 + (Math.floor(c / 256) + .5) * .5;
      const ag = { x, z, y: vloer.hoogte(x, z, 0.5, 2) ?? 0, r: 0.28, h: 1.8, goedX: x, goedZ: z };
      let hoek = r() * Math.PI * 2, v = 2 + r() * 3.5, wissel = 0, venster = [], fout = false;
      uit.bots++;
      for (let i = 0; i < stappen && !fout; i++) {
        if ((wissel -= dt) <= 0) { hoek = r() * Math.PI * 2; v = 2 + r() * 3.5; wissel = 1 + r() * 3; }
        const dx = Math.cos(hoek) * v * dt, dz = Math.sin(hoek) * v * dt, px = ag.x, pz = ag.z;
        const geraakt = bots.beweeg(ag, dx, dz);
        const h = vloer.hoogte(ag.x, ag.z, ag.y, 0.36);
        if (h === null) { uit.zonderSpan++; fout = true; uit.voorbeelden.length < 6 && uit.voorbeelden.push(['zonder span', +ag.x.toFixed(2), +ag.z.toFixed(2)]); break; }
        ag.y = h;
        const d = bots.afstand(ag.x, ag.z, ag.y, ag.y + ag.h);
        if (d < ag.r - 0.05) { uit.overlap++; fout = true; uit.voorbeelden.length < 6 && uit.voorbeelden.push(['overlap', +ag.x.toFixed(2), +ag.z.toFixed(2), +d.toFixed(3)]); break; }
        const echt = Math.hypot(ag.x - px, ag.z - pz);
        if (geraakt && echt < 0.3 * v * dt) wissel = 0;     // tegen iets aan: andere kant op
        venster.push([echt, v * dt]); if (venster.length > 90) venster.shift();
        if (venster.length === 90) { let e = 0, b2 = 0; for (const [p, q] of venster) { e += p; b2 += q; } if (e < 0.1 * b2) { uit.vast++; fout = true; uit.voorbeelden.length < 6 && uit.voorbeelden.push(['vast', +ag.x.toFixed(2), +ag.z.toFixed(2)]); } }
        uit.stappen++;
      }
    }
  }
  uit.fouten = uit.overlap + uit.zonderSpan + uit.vast; uit.ms = Date.now() - t0;
  return uit;
}
module.exports = { dwaal };
