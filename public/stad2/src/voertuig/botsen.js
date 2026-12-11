// E4 · Botsen van voertuigen (04 §3.6, §7.3). Puur rekenwerk bovenop wereld/botsing.js en wereld/vloer.js (geen three).
// - Tegen de wereld: de wagen als 3 cirkels op de lengteas plus 4 kleine op de hoeken (fiets en scooter 2 op de as). Elke cirkel gaat met
//   `bots.beweeg` (substappen ≤ 0,4·r, glijden, uitduwen, vloer binnen staphoogte) van de oude naar de nieuwe plek; uit de
//   uitkomsten volgen een nieuw midden en een nieuwe neus. Wat daarna nog overlapt wordt tot 3 keer uitgeduwd; lukt dat niet,
//   dan blijft de wagen op zijn vorige (goede) plek staan. Zo schiet hij nooit door een muur, ook niet met 44 m/s.
// - Snelheid: wat van de bedoelde verplaatsing niet gelukt is, gaat van v af (stoot = verloren snelheid, voor schade en schok).
// - Tegen elkaar: OBB-SAT met de kleinste overlap; uitduwen en impuls naar massaverhouding (e = 0,25).
// - Water: duwt de wagen tegen een kaderand waar achter laag water ligt en geen hoge borstwering staat, dan is het een plons.
import { BIT } from '../wereld/vloer.js';

const _a = { x: 0, y: 0, z: 0, r: 1, h: 1.5, goedX: 0, goedZ: 0 };

// cirkels in wagenmaten: [langs, opzij, straal]; auto: 3 op de as (r = B/2) en 4 kleine op de hoeken (r 0,26), zodat de
// hoeken niet meer dan ±0,1 m in een gevel steken; fiets en scooter 2 op de as
export function cirkels(soort) {
  if (soort._cirkels) return soort._cirkels;
  const c = [];
  if (soort.klasse === 'auto') {
    const r = soort.B / 2, half = soort.L / 2 - r, k = 0.26;
    for (let i = 0; i < 3; i++) c.push([-half + half * i, 0, r]);
    for (const a of [1, -1]) for (const b of [1, -1]) c.push([a * (soort.L / 2 - k), b * (soort.B / 2 - k), k]);
  } else for (const a of [1, -1]) c.push([a * (soort.L / 2 - 0.3), 0, 0.3]);
  soort._cirkels = c;
  return c;
}
const neusX = psi => Math.sin(psi), neusZ = psi => -Math.cos(psi);

// zet de wagen van (x0, z0, psi0) naar (t.x, t.z, t.psi) met botsen; geeft { stoot, nx, nz } (normaal van de botsing) of null
export function botsWereld(bots, t, p, y, x0, z0, psi0) {
  const C = cirkels(p), n = C.length;
  const fx1 = neusX(t.psi), fz1 = neusZ(t.psi), fx0 = neusX(psi0), fz0 = neusZ(psi0);
  let sx = 0, sz = 0, cor = 0;
  const res = botsWereld._r || (botsWereld._r = new Float64Array(16));
  _a.h = p.H || 1.5; _a.y = y;
  // rechts = (−fz, fx)
  for (let i = 0; i < n; i++) {
    const o = C[i][0], q = C[i][1]; _a.r = C[i][2];
    const ax = x0 + fx0 * o - fz0 * q, az = z0 + fz0 * o + fx0 * q, bx = t.x + fx1 * o - fz1 * q, bz = t.z + fz1 * o + fx1 * q;
    _a.x = ax; _a.z = az; _a.goedX = ax; _a.goedZ = az;
    bots.beweeg(_a, bx - ax, bz - az);
    res[i * 2] = _a.x; res[i * 2 + 1] = _a.z;
    const cx = _a.x - bx, cz = _a.z - bz; sx += cx; sz += cz; cor = Math.max(cor, Math.hypot(cx, cz));
  }
  if (cor < 1e-4) return null;
  // nieuw midden en nieuwe neus uit de uitkomsten
  let mx = 0, mz = 0; for (let i = 0; i < n; i++) { mx += res[i * 2] - fx1 * C[i][0] + fz1 * C[i][1]; mz += res[i * 2 + 1] - fz1 * C[i][0] - fx1 * C[i][1]; }
  mx /= n; mz /= n;
  // neus uit de as-cirkels (eerste en laatste op de as)
  const na = p.klasse === 'auto' ? 2 : 1;
  const vx = res[na * 2] - res[0], vz = res[na * 2 + 1] - res[1];
  let psi = Math.hypot(vx, vz) > 0.3 ? Math.atan2(vx, -vz) : t.psi;
  // niet meer laten draaien dan de botsing logisch maakt
  const d = Math.atan2(Math.sin(psi - t.psi), Math.cos(psi - t.psi)); psi = t.psi + Math.max(-0.08, Math.min(0.08, d));
  // controle: overlapt de nieuwe stand nog? dan uitduwen, en anders terug naar de oude plek
  let x = mx, z = mz, goed = false;
  for (let k = 0; k < 3 && !goed; k++) {
    goed = true; let px = 0, pz = 0;
    const fx = neusX(psi), fz = neusZ(psi);
    for (let i = 0; i < n; i++) {
      const cx = x + fx * C[i][0] - fz * C[i][1], cz = z + fz * C[i][0] + fx * C[i][1];
      _a.r = C[i][2]; _a.x = cx; _a.z = cz; _a.goedX = cx; _a.goedZ = cz;
      bots.beweeg(_a, 0, 0);
      const dx = _a.x - cx, dz = _a.z - cz;
      if (Math.abs(dx) + Math.abs(dz) > 0.005) { goed = false; px += dx; pz += dz; }
    }
    if (!goed) { x += px / n * 1.05; z += pz / n * 1.05; }
  }
  const vDoel = [t.x - x0, t.z - z0];
  if (!goed) { x = x0; z = z0; psi = psi0; }
  const L2 = vDoel[0] * vDoel[0] + vDoel[1] * vDoel[1];
  const gelukt = L2 > 1e-9 ? ((x - x0) * vDoel[0] + (z - z0) * vDoel[1]) / L2 : 1;
  t.x = x; t.z = z; t.psi = psi;
  const v0 = t.v, f = Math.max(0, Math.min(1, gelukt));
  t.v *= f; t.theta = t.theta + Math.atan2(Math.sin(t.psi - t.theta), Math.cos(t.psi - t.theta)) * (1 - f);
  const nl = Math.hypot(sx, sz) || 1;
  return { stoot: Math.abs(v0) * (1 - f), nx: sx / nl, nz: sz / nl, terug: !goed };
}

// ligt er vóór de neus water achter een lage kaderand? (plons)
export function waterVoor(bots, vloer, t, p, y) {
  if (!vloer) return false;
  const fx = neusX(t.psi) * Math.sign(t.v || 1), fz = neusZ(t.psi) * Math.sign(t.v || 1);
  const voor = p.L / 2;
  const qx = t.x + fx * (voor + 1.4), qz = t.z + fz * (voor + 1.4);
  if (vloer.span(qx, qz, y, 0.5, BIT.LOPEN | BIT.RIJDEN)) return false;            // daar is nog straat
  const w = vloer.span(qx, qz, y - 1.5, 1.2, BIT.VAREN);
  if (!w) return false;
  // hoge borstwering (brug) vlak voor de neus: dan is het een muur, geen plons
  const mx = t.x + fx * (voor + 0.35), mz = t.z + fz * (voor + 0.35);
  if (bots.afstand(mx, mz, y + 0.55, y + 1.6) < 0.6) return false;
  return true;
}

// OBB-SAT in het vlak: a, b = { x, z, psi, hl, hb }; geeft { nx, nz, diep } (normaal van a naar b) of null
const _ax = new Float64Array(8);
export function sat(a, b) {
  _ax[0] = Math.sin(a.psi); _ax[1] = -Math.cos(a.psi); _ax[2] = Math.cos(a.psi); _ax[3] = Math.sin(a.psi);
  _ax[4] = Math.sin(b.psi); _ax[5] = -Math.cos(b.psi); _ax[6] = Math.cos(b.psi); _ax[7] = Math.sin(b.psi);
  const dx = b.x - a.x, dz = b.z - a.z;
  let best = 1e9, bx = 0, bz = 0;
  for (let k = 0; k < 4; k++) {
    const ux = _ax[k * 2], uz = _ax[k * 2 + 1];
    const ra = a.hl * Math.abs(ux * _ax[0] + uz * _ax[1]) + a.hb * Math.abs(ux * _ax[2] + uz * _ax[3]);
    const rb = b.hl * Math.abs(ux * _ax[4] + uz * _ax[5]) + b.hb * Math.abs(ux * _ax[6] + uz * _ax[7]);
    const d = dx * ux + dz * uz, o = ra + rb - Math.abs(d);
    if (o <= 0) return null;
    if (o < best) { best = o; const s = d >= 0 ? 1 : -1; bx = ux * s; bz = uz * s; }
  }
  return { nx: bx, nz: bz, diep: best };
}

// botsing tussen een bestuurde wagen (t: rit-toestand) en een ander (o: { x, z, psi, hl, hb, massa, vx, vz });
// verschuift beide naar massaverhouding en geeft de impuls; o.dx/o.dz = verschuiving voor de ander
export function botsWagens(t, pa, o) {
  const A = { x: t.x, z: t.z, psi: t.psi, hl: pa.L / 2, hb: pa.B / 2 };
  const c = sat(A, o); if (!c) return null;
  const mA = pa.massa, mB = o.massa || 1e9, som = mA + mB;
  const fa = mB / som, fb = mA / som;
  t.x -= c.nx * c.diep * fa; t.z -= c.nz * c.diep * fa;
  o.dx = c.nx * c.diep * fb; o.dz = c.nz * c.diep * fb;
  // impuls langs de normaal (e = 0,25)
  const vax = Math.sin(t.theta) * t.v, vaz = -Math.cos(t.theta) * t.v;
  const vrel = (vax - (o.vx || 0)) * c.nx + (vaz - (o.vz || 0)) * c.nz;
  if (vrel > 0) {
    const j = (1 + 0.25) * vrel / (1 / mA + 1 / mB);
    const nvx = vax - j / mA * c.nx, nvz = vaz - j / mA * c.nz;
    t.v = nvx * Math.sin(t.theta) - nvz * Math.cos(t.theta);
    o.dvx = j / mB * c.nx; o.dvz = j / mB * c.nz;
    return { stoot: j / mA, nx: c.nx, nz: c.nz };
  }
  o.dvx = 0; o.dvz = 0;
  return { stoot: 0, nx: c.nx, nz: c.nz };
}
