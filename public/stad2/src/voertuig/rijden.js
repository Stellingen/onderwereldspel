// E4 · Rijmodel "koers volgt neus" op 60 Hz (04 §7.2). Puur rekenwerk, zonder three: draait in de browser en in Node (tests).
//   toestand: x, z, ψ (neus), θ (rijrichting), v (langs θ, m/s), ω; invoer: gas g 0..1, rem r 0..1, stuur s −1..1, handrem h
//   δmax(v) = 34°/(1 + |v|/9) · ω_kin = v·tan(s·δmax)/wielbasis · ω_max = ay·grip/max(|v|, 1) · ω = clamp(ω_kin, ±ω_max)
//   handrem: ω = ω_kin·1,25 en Kg 2,5 (driften) · θ += hoekverschil(ψ, θ)·min(1, Kg·grip·dt)
//   a = g·a0·(1 − (v/vmax)²) − r·rem·sign(v) − 0,6·sign(v) − 0,0012·v·|v|
// Uitbreken: vraagt het stuur meer dan 1,25 × wat de banden geven boven 9 m/s, dan breekt de achterkant uit: Kg × 0,3 en ψ
// draait door tot 1,15 × ω_max, zodat de wagen schuift tot je terugstuurt of gas loslaat.
// Achteruit hooguit 7 m/s. Weergave: kap duikt tot 2° bij remmen, helt tot 3° in de bocht; fiets en scooter tot 30°.
import { SOORTEN, KMU } from './soorten.js';

const D = Math.PI / 180;
export const hoek = a => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };

// a0 zo dat 0-50 km/u de tabelwaarde haalt (bisectie, 60 Hz zoals het spel)
function nul50(p, a0) {
  let v = 0, t = 0; const vm = p.vmax * KMU, doel = 50 * KMU;
  while (v < doel && t < 20) { const a = a0 * (1 - (v / vm) ** 2) - 0.6 - 0.0012 * v * v; v += a / 60; t += 1 / 60; }
  return t;
}
export const PARAM = {};
for (const [naam, s] of Object.entries(SOORTEN)) {
  let a0 = s.a0;
  if (s.nul50) { let lo = s.a0, hi = s.a0 * 2; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (nul50(s, m) > s.nul50) lo = m; else hi = m; } a0 = Math.max(s.a0, hi); }
  PARAM[naam] = { ...s, a0, vmaxMs: s.vmax * KMU, vsprintMs: (s.vsprint || s.vmax) * KMU };
}
export const tijdNul50 = naam => nul50(PARAM[naam], PARAM[naam].a0);

export function nieuweRit(soort, x = 0, z = 0, psi = 0) {
  return { soort, p: PARAM[soort], x, z, psi, theta: psi, v: 0, omega: 0, a: 0, slip: 0, uitbreken: 0, kap: 0, hel: 0, stuurHoek: 0, remt: false };
}

// één stap; inv = { g, r, s, h, sprint }. Geeft de toestand terug (in place).
export function stapRit(t, inv, dt, grip = 1) {
  const p = t.p, v = t.v;
  const vmax = inv.sprint && p.vsprintMs ? p.vsprintMs : p.vmaxMs;
  const dMax = 34 * D / (1 + Math.abs(v) / 9);
  const delta = inv.s * dMax;
  const wKin = v * Math.tan(delta) / p.wb;
  const wMax = p.ay * grip / Math.max(Math.abs(v), 1);
  let w, Kg = p.Kg;
  if (inv.h) { w = wKin * 1.25; Kg = 2.5; }
  else {
    w = Math.max(-wMax, Math.min(wMax, wKin));
    const vraag = Math.abs(wKin) / wMax;
    // uitbreken: te hard sturen bij snelheid (alleen auto's; een fiets glijdt niet weg in het spel)
    if (p.klasse === 'auto' && vraag > 1.25 && Math.abs(v) > 9) t.uitbreken = Math.min(1, t.uitbreken + dt * 3);
    else t.uitbreken = Math.max(0, t.uitbreken - dt * (vraag < 1 ? 2.5 : 0.8));
    if (t.uitbreken > 0) { w = Math.sign(wKin) * wMax * (1 + 0.15 * t.uitbreken); Kg = p.Kg * (1 - 0.7 * t.uitbreken); }
  }
  t.omega = w; t.stuurHoek = delta;
  t.psi = hoek(t.psi + w * dt);
  t.theta = hoek(t.theta + hoek(t.psi - t.theta) * Math.min(1, Kg * grip * dt));
  t.slip = hoek(t.psi - t.theta);
  // langs: gas, rem, rol- en luchtweerstand; achteruit als je remt terwijl je (bijna) stilstaat
  const sg = Math.sign(v);
  let a = 0;
  if (inv.g > 0) a += inv.g * p.a0 * (1 - Math.min(1, (Math.max(0, v) / vmax) ** 2));
  if (inv.g < 0) a += inv.g * p.a0 * 0.6 * (1 - Math.min(1, (Math.min(0, v) / 7) ** 2));       // achteruit, max 7 m/s
  a -= inv.r * p.rem * sg;
  if (inv.h) a -= 0.45 * p.rem * sg;
  a -= 0.6 * sg + 0.0012 * v * Math.abs(v);
  // dwars schuiven kost snelheid
  a -= Math.abs(Math.sin(t.slip)) * 6 * sg;
  let nv = v + a * dt;
  // remmen en weerstand brengen tot stilstand, nooit erdoorheen
  if (sg !== 0 && Math.sign(nv) === -sg && !((sg > 0 && inv.g < 0) || (sg < 0 && inv.g > 0))) nv = 0;
  if (Math.abs(nv) < 0.02 && !inv.g) nv = 0;
  t.a = (nv - v) / dt; t.v = nv;
  t.remt = (inv.r > 0.05 && Math.abs(nv) > 0.1) || inv.h || t.a < -3;
  t.x += Math.sin(t.theta) * nv * dt; t.z -= Math.cos(t.theta) * nv * dt;
  // weergave: duiken en hellen (gedempt)
  const kapDoel = Math.max(-2, Math.min(2, -t.a / p.rem * 2)) * D;
  const lat = nv * w;   // dwarsversnelling
  const helDoel = p.klasse === 'twee' ? Math.max(-30 * D, Math.min(30 * D, Math.atan(lat / 9.81))) : Math.max(-3, Math.min(3, -lat / p.ay * 3)) * D;
  const k = 1 - Math.exp(-dt * 8);
  t.kap += (kapDoel - t.kap) * k; t.hel += (helDoel - t.hel) * k;
  return t;
}

// Invoer naar g, r, s, h. Toetsen: stuur volgt het doel met 7/s, terug met 10/s. Stick (telefoon): de auto stuurt naar de
// stickrichting in de wereld, de uitslag is gas; wijst de stick meer dan 120° achteruit, dan remt en rijdt hij achteruit.
export function leesInvoer(uit, t, as, { stick = false, yaw = 0, handrem = false, rem = false, dt = 1 / 60, sprint = false }) {
  let g = 0, r = 0, sDoel = 0;
  if (stick && (as.x || as.y)) {
    const m = Math.min(1, Math.hypot(as.x, as.y));
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const wx = as.x * cy + as.y * sy, wz = as.x * sy - as.y * cy;
    const fi = Math.atan2(wx, -wz), e = hoek(fi - t.psi);
    if (Math.abs(e) < 120 * D) { g = m; sDoel = Math.max(-1, Math.min(1, e / (35 * D))); if (t.v < -0.3) { r = m; g = 0; } }
    else { const e2 = hoek(fi - t.psi - Math.PI); if (t.v > 0.5) r = m; else { g = -m; sDoel = -Math.max(-1, Math.min(1, e2 / (35 * D))); } }
  } else {
    sDoel = Math.max(-1, Math.min(1, as.x || 0));
    const y = as.y || 0;
    if (y > 0) { if (t.v < -0.3) r = y; else g = y; }
    else if (y < 0) { if (t.v > 0.5) r = -y; else g = y; }
  }
  if (rem) { r = 1; if (g > 0) g = 0; }
  // toetsen: volgen met 7/s naar een doel, 10/s terug naar 0; stick direct
  const s0 = uit.s || 0;
  if (stick) uit.s = sDoel;
  else { const k = sDoel === 0 || Math.sign(sDoel) !== Math.sign(s0) ? 10 : 7; const d = sDoel - s0; uit.s = s0 + Math.sign(d) * Math.min(Math.abs(d), k * dt); }
  uit.g = g; uit.r = r; uit.h = handrem; uit.sprint = sprint;
  return uit;
}
