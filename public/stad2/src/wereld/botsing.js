// Botsen (04 §3.6, A09): lijnen (gevels, kaderanden, borstweringen) en cirkels (bomen, palen) met een hoogteband.
// Twee bronnen: per chunk uit het `a`-bestand (typed arrays met emmers van 4 m, 32 × 32 per chunk) en losse stukken
// (proefstraat van E1, tests, later deuren) in een eigen emmerkaart. Bewegen met substeps en glijden langs de lijn; nooit
// vast (laatste goede plek). Met een vloer erbij (wereld/vloer.js) is een cel zonder loopbare span ook een muur, en een
// chunk zonder `a` een zachte muur (04 §3.5).
//   bots.beweeg(agent, dx, dz)   agent = { x, y, z, r, h }
//   bots.straal(van, naar, r)     → deel van de weg dat vrij is (0..1), voor de camera
//   bots.zetChunk(sleutel, a) / bots.wegChunk(sleutel)     bots.lijn(...) / bots.cirkel(...) / bots.weg(item)
const EMMER = 4, CHUNK = 128, NE = 32;

export function maakBotsing({ vloer = null } = {}) {
  const lijnen = [], cirkels = [], emmers = new Map(), chunks = new Map();
  const sleutel = (i, j) => i * 100003 + j;
  const inEmmers = (x0, z0, x1, z1, item) => {
    for (let i = Math.floor(x0 / EMMER); i <= Math.floor(x1 / EMMER); i++)
      for (let j = Math.floor(z0 / EMMER); j <= Math.floor(z1 / EMMER); j++) {
        const k = sleutel(i, j); let e = emmers.get(k); if (!e) { e = []; emmers.set(k, e); } e.push(item);
      }
  };
  // kandidaten: één platte lijst [soort, a, index] zonder allocatie per item
  const kand = { n: 0, soort: new Uint8Array(4096), a: new Array(4096), i: new Int32Array(4096), los: [] };
  const gezien = new Set();
  function rond(x0, z0, x1, z1) {
    kand.n = 0; kand.los.length = 0; gezien.clear();
    // losse stukken
    if (emmers.size) for (let i = Math.floor(x0 / EMMER); i <= Math.floor(x1 / EMMER); i++)
      for (let j = Math.floor(z0 / EMMER); j <= Math.floor(z1 / EMMER); j++) {
        const e = emmers.get(sleutel(i, j)); if (!e) continue;
        for (const it of e) if (!gezien.has(it)) { gezien.add(it); kand.los.push(it); }
      }
    // chunks
    for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) for (let cz = Math.floor(z0 / CHUNK); cz <= Math.floor(z1 / CHUNK); cz++) {
      const a = chunks.get(cx * 64 + cz); if (!a) continue;
      const nl = a.lijnen.length / 4;
      const i0 = Math.max(0, Math.floor((x0 - a.x0) / EMMER)), i1 = Math.min(NE - 1, Math.floor((x1 - a.x0) / EMMER));
      const j0 = Math.max(0, Math.floor((z0 - a.z0) / EMMER)), j1 = Math.min(NE - 1, Math.floor((z1 - a.z0) / EMMER));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const b = j * NE + i;
        for (let q = a.emOff[b]; q < a.emOff[b + 1]; q++) {
          const id = a.emIdx[q];
          if (kand.n >= kand.i.length) break;
          // ontdubbelen binnen een chunk met een stempel per chunk
          if (a._stempel[id] === a._ronde) continue; a._stempel[id] = a._ronde;
          kand.soort[kand.n] = id < nl ? 0 : 1; kand.a[kand.n] = a; kand.i[kand.n] = id < nl ? id : id - nl; kand.n++;
        }
      }
      a._ronde = (a._ronde + 1) & 0xffff || 1;
    }
  }
  const P = { ax: 0, az: 0, bx: 0, bz: 0, y0: 0, y1: 0, x: 0, z: 0, r: 0, c: false };
  // haal kandidaat k in P (zonder allocatie)
  function lees(k) {
    if (k >= kand.n) { const s = kand.los[k - kand.n]; P.c = !!s.c; if (s.c) { P.x = s.x; P.z = s.z; P.r = s.r; } else { P.ax = s.ax; P.az = s.az; P.bx = s.bx; P.bz = s.bz; } P.y0 = s.y0; P.y1 = s.y1; return; }
    const a = kand.a[k], i = kand.i[k];
    if (kand.soort[k] === 0) { const j = i * 4; P.c = false; P.ax = a.lijnen[j]; P.az = a.lijnen[j + 1]; P.bx = a.lijnen[j + 2]; P.bz = a.lijnen[j + 3]; P.y0 = a.lijnY[i * 2] / 100; P.y1 = a.lijnY[i * 2 + 1] / 100; }
    else { const j = i * 3; P.c = true; P.x = a.cirkels[j]; P.z = a.cirkels[j + 1]; P.r = a.cirkels[j + 2]; P.y0 = a.cirkelY[i * 2] / 100; P.y1 = a.cirkelY[i * 2 + 1] / 100; }
  }

  function duw(a) {
    let geraakt = false;
    rond(a.x - a.r - 1, a.z - a.r - 1, a.x + a.r + 1, a.z + a.r + 1);
    const n = kand.n + kand.los.length;
    for (let k = 0; k < n; k++) {
      lees(k);
      if (a.y + a.h < P.y0 || a.y > P.y1) continue;              // buiten de hoogteband
      let px, pz;
      if (P.c) { px = P.x; pz = P.z; }
      else {
        const vx = P.bx - P.ax, vz = P.bz - P.az, l2 = vx * vx + vz * vz;
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((a.x - P.ax) * vx + (a.z - P.az) * vz) / l2)) : 0;
        px = P.ax + vx * t; pz = P.az + vz * t;
      }
      const dx = a.x - px, dz = a.z - pz, d = Math.hypot(dx, dz), r = a.r + (P.c ? P.r : 0);
      if (d < r) {
        geraakt = true;
        if (d > 1e-6) { a.x = px + dx / d * r; a.z = pz + dz / d * r; }
        else if (!P.c) { const nx = -(P.bz - P.az), nz = P.bx - P.ax, l = Math.hypot(nx, nz) || 1; a.x = px + nx / l * r; a.z = pz + nz / l * r; }
      }
    }
    return geraakt;
  }

  // mag de agent hier staan? (vloer: loopbare span binnen staphoogte; geen vloer = altijd)
  const magStaan = a => !vloer || vloer.span(a.x, a.z, a.y, 0.35) !== null;

  const bots = {
    lijnen, cirkels, chunks,
    vloer,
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
    zetChunk(k, a) { a._stempel = new Uint16Array(a.lijnen.length / 4 + a.cirkels.length / 3); a._ronde = 1; chunks.set(k, a); },
    wegChunk(k) { chunks.delete(k); },
    // bewegen met substeps van ≤ 0,4 × r en glijden; geeft terug of er iets geraakt is
    beweeg(a, dx, dz) {
      const l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / (a.r * 0.4)));
      let geraakt = false;
      for (let i = 0; i < n; i++) {
        const x0 = a.x, z0 = a.z;
        a.x += dx / n; a.z += dz / n;
        let los = false;
        for (let k = 0; k < 5; k++) { if (!duw(a)) { los = true; break; } geraakt = true; }
        // in een scherpe hoek lukt uitduwen niet: dan deze substap niet zetten (nooit in een muur)
        if (!los && duw(a)) { a.x = x0; a.z = z0; }
        if (!magStaan(a)) {
          // glijden langs de rand van de vloer: eerst alleen x, dan alleen z, anders blijven staan
          geraakt = true;
          a.x = x0 + dx / n; a.z = z0;
          if (!magStaan(a) || (duw(a), !magStaan(a))) { a.x = x0; a.z = z0 + dz / n; if (!magStaan(a) || (duw(a), !magStaan(a))) { a.x = x0; a.z = z0; } }
        }
      }
      if (Number.isFinite(a.x) && Number.isFinite(a.z)) { a.goedX = a.x; a.goedZ = a.z; } else { a.x = a.goedX; a.z = a.goedZ; }
      return geraakt;
    },
    // bol van van → naar (3D-punten {x,y,z}); deel van de weg dat vrij is. Alleen lijnen (gevels); cirkels blokkeren de
    // camera niet (bomen en palen worden later weggedithered, 04 §8.1).
    straal(van, naar, r) {
      const dx = naar.x - van.x, dz = naar.z - van.z, dy = naar.y - van.y;
      let tMin = 1;
      rond(Math.min(van.x, naar.x) - r - 1, Math.min(van.z, naar.z) - r - 1, Math.max(van.x, naar.x) + r + 1, Math.max(van.z, naar.z) + r + 1);
      const n = kand.n + kand.los.length;
      for (let k = 0; k < n; k++) {
        lees(k); if (P.c) continue;
        const t = sweep(van.x, van.z, dx, dz, P, r);
        if (t < tMin) { const y = van.y + dy * t; if (y >= P.y0 - r && y <= P.y1 + r) tMin = t; }
      }
      return Math.max(0, tMin);
    },
    // dichtstbijzijnde afstand van (x, z) tot een lijn (voor de dwaalbots en de controle)
    afstand(x, z, y0 = -50, y1 = 50) {
      rond(x - 2, z - 2, x + 2, z + 2); let m = 9;
      const n = kand.n + kand.los.length;
      for (let k = 0; k < n; k++) {
        lees(k); if (y1 < P.y0 || y0 > P.y1) continue;
        let d;
        if (P.c) d = Math.hypot(x - P.x, z - P.z) - P.r;
        else { const vx = P.bx - P.ax, vz = P.bz - P.az, l2 = vx * vx + vz * vz, t = l2 > 0 ? Math.max(0, Math.min(1, ((x - P.ax) * vx + (z - P.az) * vz) / l2)) : 0; d = Math.hypot(x - P.ax - vx * t, z - P.az - vz * t); }
        if (d < m) m = d;
      }
      return m;
    },
    info() { let l = lijnen.length, c = cirkels.length; for (const a of chunks.values()) { l += a.lijnen.length / 4; c += a.cirkels.length / 3; } return { lijnen: l, cirkels: c, chunks: chunks.size }; },
  };
  return bots;
}

// straal (ox,oz)+t(dx,dz) tegen een lijnstuk met dikte r (rechthoek + twee halve cirkels); kleinste t in [0,1] of 1
function sweep(ox, oz, dx, dz, s, r) {
  let best = 1;
  const vx = s.bx - s.ax, vz = s.bz - s.az, L = Math.hypot(vx, vz); if (L < 1e-6) return 1;
  const ux = vx / L, uz = vz / L, nx = -uz, nz = ux;
  const dn = dx * nx + dz * nz;
  const on = (ox - s.ax) * nx + (oz - s.az) * nz, ou = (ox - s.ax) * ux + (oz - s.az) * uz;
  if (Math.abs(on) < r && ou >= 0 && ou <= L) return 0;
  if (Math.abs(dn) > 1e-9) for (const kant of [r, -r]) {
    const t = (kant - on) / dn;
    if (t >= 0 && t < best) { const u = ou + (dx * ux + dz * uz) * t; if (u >= 0 && u <= L) best = t; }
  }
  for (let e = 0; e < 2; e++) {
    const cx = e ? s.bx : s.ax, cz = e ? s.bz : s.az;
    const fx = ox - cx, fz = oz - cz, a = dx * dx + dz * dz, b = 2 * (fx * dx + fz * dz), c = fx * fx + fz * fz - r * r;
    if (c < 0) return 0;
    const disc = b * b - 4 * a * c; if (disc < 0 || a < 1e-12) continue;
    const t = (-b - Math.sqrt(disc)) / (2 * a); if (t >= 0 && t < best) best = t;
  }
  return best;
}
