// Vloeren als gestapelde spans (04 §3.6). Per chunk een raster van 256 × 256 cellen van 0,5 m (`a`-bestand):
//   cel     Uint8  bits van de laagste span: LOPEN RIJDEN VAREN STOEP OVERSTEEK NOODRIJDEN DEUR MEER
//   vloer   Uint8  index in vlakken (0 = geen vloer); vlak i: h = a + bx·lx + bz·lz (lx, lz in m vanaf de chunkhoek)
//   ruimte  Uint8  afstand tot de dichtstbijzijnde lijn in 0,1 m      plafond Uint8 vrije hoogte in 0,1 m (255 = open)
//   extra   spans boven de basis (brugdek boven het water): ecel Uint16, ebits, evloer, eruimte, eplafond (op cel gesorteerd)
// De basis is de laagste vloer (water onder de brug); straat en brugdek zijn spans. Draait in de browser en in Node.
//   vloer.zet(sleutel, a)  vloer.weg(sleutel)  vloer.hoogte(x, z, y, stap) → hoogte of null  vloer.span(x, z, y, stap)
export const BIT = { LOPEN: 1, RIJDEN: 2, VAREN: 4, STOEP: 8, OVERSTEEK: 16, NOODRIJDEN: 32, DEUR: 64, MEER: 128 };
export const CHUNK = 128, CEL = 0.5, N = 256;
export const sleutel = (cx, cz) => cx * 64 + cz;

export function maakVloer() {
  const chunks = new Map();
  const uit = { y: 0, bits: 0, plafond: 255, ruimte: 0 };
  // binaire zoektocht naar de eerste extra span van een cel
  function eerste(a, c) { let lo = 0, hi = a.ecel.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a.ecel[m] < c) lo = m + 1; else hi = m; } return lo; }
  const vlak = (a, v, lx, lz) => { const j = v * 3; return a.vlakken[j] + a.vlakken[j + 1] * lx + a.vlakken[j + 2] * lz; };

  const vloer = {
    chunks,
    zet(k, a) { chunks.set(k, a); },
    weg(k) { chunks.delete(k); },
    data(x, z) { return chunks.get(sleutel(Math.floor(x / CHUNK), Math.floor(z / CHUNK))) || null; },
    // beste loopbare span op (x, z) voor iemand op hoogte y: de hoogste binnen `stap` erboven, anders de hoogste eronder
    // (omlaag hooguit één trede: wie verder zou vallen, krijgt null)
    span(x, z, y, stap = 0.35, bits = BIT.LOPEN) {
      const a = vloer.data(x, z); if (!a) return null;
      const lx = x - a.x0, lz = z - a.z0, i = Math.floor(lx / CEL), j = Math.floor(lz / CEL);
      if (i < 0 || j < 0 || i >= N || j >= N) return null;
      const c = j * N + i;
      let best = null, bestY = -1e9;
      const kies = (b, v, pl, ru) => {
        if (!(b & bits) || !v) return;
        const h = vlak(a, v, lx, lz);
        if (h <= y + stap && h >= y - stap - 0.05 && h > bestY) { bestY = h; best = { y: h, bits: b, plafond: pl, ruimte: ru }; }
      };
      kies(a.cel[c], a.vloer[c], a.plafond[c], a.ruimte[c]);
      if (a.cel[c] & BIT.MEER) for (let e = eerste(a, c); e < a.ecel.length && a.ecel[e] === c; e++) kies(a.ebits[e], a.evloer[e], a.eplafond[e], a.eruimte[e]);
      if (!best) return null;
      uit.y = best.y; uit.bits = best.bits; uit.plafond = best.plafond; uit.ruimte = best.ruimte;
      return uit;
    },
    hoogte(x, z, y, stap = 0.35) { const s = vloer.span(x, z, y, stap); return s ? s.y : null; },
    // alle spans van een cel (voor tests en de controle)
    spans(x, z) {
      const a = vloer.data(x, z); if (!a) return [];
      const lx = x - a.x0, lz = z - a.z0, c = Math.floor(lz / CEL) * N + Math.floor(lx / CEL), l = [];
      if (a.vloer[c]) l.push({ y: vlak(a, a.vloer[c], lx, lz), bits: a.cel[c] });
      if (a.cel[c] & BIT.MEER) for (let e = eerste(a, c); e < a.ecel.length && a.ecel[e] === c; e++) l.push({ y: vlak(a, a.evloer[e], lx, lz), bits: a.ebits[e] });
      return l;
    },
  };
  return vloer;
}
