// Botsen (04 §3.6, A09), eerste versie voor E1: lijnen (gevels, kaderanden, relingen) en cirkels (bomen, palen) met een
// hoogteband, in emmers van 4 m. Bewegen met substeps en glijden langs de lijn; nooit vast (laatste goede plek).
// Vanaf E2 komen de lijnen uit het `a`-bestand van een chunk en komen de vloeren erbij (vloer.js).
//   bots.beweeg(agent, dx, dz)   agent = { x, y, z, r, h }
//   bots.straal(van, naar, r)     → deel van de weg dat vrij is (0..1), voor de camera
const EMMER = 4;

export function maakBotsing() {
  const lijnen = [], cirkels = [], emmers = new Map();
  const sleutel = (i, j) => i * 100003 + j;
  const inEmmers = (x0, z0, x1, z1, item) => {
    for (let i = Math.floor(x0 / EMMER); i <= Math.floor(x1 / EMMER); i++)
      for (let j = Math.floor(z0 / EMMER); j <= Math.floor(z1 / EMMER); j++) {
        const k = sleutel(i, j); let e = emmers.get(k); if (!e) { e = []; emmers.set(k, e); } e.push(item);
      }
  };
  const gezien = new Set(), kand = [];
  function rond(x0, z0, x1, z1) {
    gezien.clear(); kand.length = 0;
    for (let i = Math.floor(x0 / EMMER); i <= Math.floor(x1 / EMMER); i++)
      for (let j = Math.floor(z0 / EMMER); j <= Math.floor(z1 / EMMER); j++) {
        const e = emmers.get(sleutel(i, j)); if (!e) continue;
        for (const it of e) if (!gezien.has(it)) { gezien.add(it); kand.push(it); }
      }
    return kand;
  }

  function duw(a) {
    let geraakt = false;
    const lijst = rond(a.x - a.r - 1, a.z - a.r - 1, a.x + a.r + 1, a.z + a.r + 1);
    for (const s of lijst) {
      if (a.y + a.h < s.y0 || a.y > s.y1) continue;              // buiten de hoogteband
      let px, pz;
      if (s.c) { px = s.x; pz = s.z; }
      else {
        const vx = s.bx - s.ax, vz = s.bz - s.az, l2 = vx * vx + vz * vz;
        const t = Math.max(0, Math.min(1, ((a.x - s.ax) * vx + (a.z - s.az) * vz) / l2));
        px = s.ax + vx * t; pz = s.az + vz * t;
      }
      const dx = a.x - px, dz = a.z - pz, d = Math.hypot(dx, dz), r = a.r + (s.c ? s.r : 0);
      if (d < r) {
        geraakt = true;
        if (d > 1e-6) { a.x = px + dx / d * r; a.z = pz + dz / d * r; }
        else if (!s.c) { const nx = -(s.bz - s.az), nz = s.bx - s.ax, l = Math.hypot(nx, nz); a.x = px + nx / l * r; a.z = pz + nz / l * r; }
      }
    }
    return geraakt;
  }

  const bots = {
    lijnen, cirkels,
    lijn(ax, az, bx, bz, y0 = -50, y1 = 50) {
      const s = { ax, az, bx, bz, y0, y1 }; lijnen.push(s);
      inEmmers(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), s); return s;
    },
    cirkel(x, z, r, y0 = -50, y1 = 50) { const s = { c: true, x, z, r, y0, y1 }; cirkels.push(s); inEmmers(x - r, z - r, x + r, z + r, s); return s; },
    // een losse lijn of cirkel weer weghalen (tests, deuren)
    weg(s) {
      const l = s.c ? cirkels : lijnen, i = l.indexOf(s); if (i >= 0) l.splice(i, 1);
      for (const e of emmers.values()) { const j = e.indexOf(s); if (j >= 0) e.splice(j, 1); }
    },
    // bewegen met substeps van ≤ 0,4 × r en glijden; geeft terug of er iets geraakt is
    beweeg(a, dx, dz) {
      const l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / (a.r * 0.4)));
      let geraakt = false;
      for (let i = 0; i < n; i++) {
        a.x += dx / n; a.z += dz / n;
        for (let k = 0; k < 3; k++) { if (!duw(a)) break; geraakt = true; }
      }
      if (Number.isFinite(a.x) && Number.isFinite(a.z)) { a.goedX = a.x; a.goedZ = a.z; } else { a.x = a.goedX; a.z = a.goedZ; }
      return geraakt;
    },
    // bol van van → naar (3D-punten {x,y,z}); deel van de weg dat vrij is. Alleen lijnen (gevels); cirkels blokkeren de
    // camera niet (bomen en palen worden later weggedithered, 04 §8.1).
    straal(van, naar, r) {
      const dx = naar.x - van.x, dz = naar.z - van.z, dy = naar.y - van.y;
      let tMin = 1;
      const lijst = rond(Math.min(van.x, naar.x) - r - 1, Math.min(van.z, naar.z) - r - 1, Math.max(van.x, naar.x) + r + 1, Math.max(van.z, naar.z) + r + 1);
      for (const s of lijst) {
        if (s.c) continue;
        const t = sweep(van.x, van.z, dx, dz, s, r);
        if (t < tMin) { const y = van.y + dy * t; if (y >= s.y0 - r && y <= s.y1 + r) tMin = t; }
      }
      return Math.max(0, tMin);
    },
    info() { return { lijnen: lijnen.length, cirkels: cirkels.length, emmers: emmers.size }; },
  };
  return bots;
}

// straal (ox,oz)+t(dx,dz) tegen een lijnstuk met dikte r (rechthoek + twee halve cirkels); kleinste t in [0,1] of 1
function sweep(ox, oz, dx, dz, s, r) {
  let best = 1;
  const vx = s.bx - s.ax, vz = s.bz - s.az, L = Math.hypot(vx, vz); if (L < 1e-6) return 1;
  const ux = vx / L, uz = vz / L, nx = -uz, nz = ux;
  const dn = dx * nx + dz * nz;
  // al binnen de dikte: niet vooruit
  const on = (ox - s.ax) * nx + (oz - s.az) * nz, ou = (ox - s.ax) * ux + (oz - s.az) * uz;
  if (Math.abs(on) < r && ou >= 0 && ou <= L) return 0;
  if (Math.abs(dn) > 1e-9) for (const kant of [r, -r]) {
    const t = (kant - on) / dn;
    if (t >= 0 && t < best) { const u = ou + (dx * ux + dz * uz) * t; if (u >= 0 && u <= L) best = t; }
  }
  for (const [cx, cz] of [[s.ax, s.az], [s.bx, s.bz]]) {
    const fx = ox - cx, fz = oz - cz, a = dx * dx + dz * dz, b = 2 * (fx * dx + fz * dz), c = fx * fx + fz * fz - r * r;
    if (c < 0) return 0;
    const disc = b * b - 4 * a * c; if (disc < 0 || a < 1e-12) continue;
    const t = (-b - Math.sqrt(disc)) / (2 * a); if (t >= 0 && t < best) best = t;
  }
  return best;
}
