// Bewegingen uit een generator (04 §6.2): staan (ademen, gewicht op één been), lopen en rennen. De fase loopt met de
// afgelegde weg (fase += weg / pasLengte), en de voeten staan tijdens het steunen stil op de grond: de enkel volgt een baan
// die met precies de loopsnelheid naar achteren gaat (hiel, plat, bal), de benen volgen met tweebots-IK en het bekken zakt
// zo ver als nodig is om de steunvoet te bereiken. Zonder THREE: een pose is een rij Euler-hoeken (YXZ) per bot plus een
// verschuiving van het bekken.
//   nieuwePose() · staan(pose, t, been, opt) · gang(pose, fase, v, ren, been) · mengPose(uit, a, b, t) · pasLengte(v, ren)
import { BOT, AANTAL } from './skelet.js';
import { tweeBot } from './ik.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const glad = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
// voet t.o.v. de enkel (in de rustpose): hiel en bal, beide op de grond
const HIEL = [-0.055, -0.085], BAL = [0.14, -0.085], ENKEL_H = 0.09;

export function nieuwePose() { return { rot: new Float32Array(AANTAL * 3), wortel: new Float32Array(3), voet: [{ f: 0, y: 0, p: 0, steun: false }, { f: 0, y: 0, p: 0, steun: false }] }; }
export function wisPose(p) { p.rot.fill(0); p.wortel.fill(0); return p; }
const zet = (p, b, x, y, z) => { p.rot[b * 3] = x; p.rot[b * 3 + 1] = y; p.rot[b * 3 + 2] = z; };
const plus = (p, b, x, y, z) => { p.rot[b * 3] += x; p.rot[b * 3 + 1] += y; p.rot[b * 3 + 2] += z; };

export function mengPose(uit, a, b, t) {
  for (let i = 0; i < uit.rot.length; i++) uit.rot[i] = a.rot[i] + (b.rot[i] - a.rot[i]) * t;
  for (let i = 0; i < 3; i++) uit.wortel[i] = a.wortel[i] + (b.wortel[i] - a.wortel[i]) * t;
  return uit;
}

// pasLengte = de weg van één hele cyclus (twee stappen). Lopen 2,0 m/s: 1,6 m (0,8 s); rennen 5,5 m/s: 2,9 m (0,53 s).
// Korter dan 04 (2,0 m bij lopen) omdat de voeten anders schuiven of het bekken diep moet zakken bij 1,80 m (zie verslag).
export function pasLengte(v, ren) {
  const loop = Math.min(1.6, Math.max(0.85, 0.85 + 0.375 * v));
  const renC = Math.min(3.1, Math.max(2.2, 0.9 + 0.36 * v));
  return lerp(loop, renC, ren);
}

// de enkelbaan van één been bij fase φ (0..1, 0 = hiel neer) → {f, y, p, steun}
const _r = (p, v) => [v[0] * Math.cos(p) - v[1] * Math.sin(p), v[0] * Math.sin(p) + v[1] * Math.cos(p)];
function enkelBaan(phi, C, ren, uit) {
  const beta = lerp(0.56, 0.34, ren), E = beta * C, F0 = E * lerp(0.44, 0.34, ren);
  const sH = lerp(0.14, 0, ren), sT = lerp(0.58, 0.42, ren), pH = lerp(0.36, 0, ren), pT = lerp(0.85, 0.95, ren);
  const stand = s => {
    const plat = F0 - E * s;                                                 // enkel als de voet plat zou staan
    if (s < sH) { const p = pH * Math.pow(1 - s / sH, 2), r = _r(p, HIEL); return { f: plat + HIEL[0] - r[0], y: 0.005 - r[1], p }; }
    if (s > sT) { const p = -pT * Math.pow((s - sT) / (1 - sT), 1.5), r = _r(p, BAL); return { f: plat + BAL[0] - r[0], y: 0.005 - r[1], p }; }
    return { f: plat, y: ENKEL_H, p: 0 };
  };
  phi = ((phi % 1) + 1) % 1;
  if (phi < beta) { const s = phi / beta, a = stand(s); uit.f = a.f; uit.y = a.y; uit.p = a.p; uit.steun = true; return uit; }
  const u = (phi - beta) / (1 - beta), a1 = stand(1), a0 = stand(0);
  const e = ren > 0.5 ? glad(Math.pow(u, 1.35)) : glad(u);
  const lift = lerp(0.1, 0.3, ren) * Math.pow(Math.sin(Math.PI * Math.min(1, u * (1 + 0.25 * ren))), 0.9);
  uit.f = lerp(a1.f, a0.f, e) - ren * 0.12 * Math.sin(Math.PI * u) * (1 - u);   // rennen: de hiel eerst omhoog naar achteren
  uit.y = lerp(a1.y, a0.y, u) + lift;
  uit.p = lerp(a1.p, a0.p, glad(u)) + 0.12 * Math.sin(Math.PI * u) * (1 - ren);
  uit.steun = false;
  return uit;
}

const _ik = { heup: 0, knie: 0, gestrekt: false };
// been in het zijvlak plus zijwaarts: doel (f, y) voor de enkel, zijwaarts dx t.o.v. de heup
function zetBeen(p, kant, been, H, doel, dx, uitDraai, rolBekken) {
  const b = kant < 0 ? BOT.bovenbeenL : BOT.bovenbeenR, o = b + 2, v = b + 4;
  const dv = H - doel.y, d = Math.hypot(dv, dx);
  tweeBot(been.L1, been.L2, doel.f, d, _ik);
  const z = Math.atan2(dx, dv) - rolBekken;
  zet(p, b, _ik.heup, uitDraai, z);
  zet(p, o, -_ik.knie, 0, 0);
  zet(p, v, doel.p - _ik.heup + _ik.knie, 0, 0);
}
// hoogte die de heup hooguit mag hebben om de enkel (f, y) te bereiken
const reik = (been, doel) => doel.y + Math.sqrt(Math.max(0, Math.pow((been.L1 + been.L2) * 0.995, 2) - doel.f * doel.f));

const _L = { f: 0, y: 0, p: 0, steun: false }, _R = { f: 0, y: 0, p: 0, steun: false };
// lopen en rennen: fase 0..1 (0 = linkerhiel neer), v in m/s, ren 0..1
export function gang(p, fase, v, ren, been) {
  wisPose(p);
  const C = pasLengte(v, ren);
  enkelBaan(fase, C, ren, _L); enkelBaan(fase + 0.5, C, ren, _R);
  let H = been.heup - lerp(0.012, 0.05, ren);
  if (_L.steun) H = Math.min(H, reik(been, _L));
  if (_R.steun) H = Math.min(H, reik(been, _R));
  if (ren > 0) H += ren * 0.022 * Math.max(0, Math.cos(TAU * 2 * (fase - 0.2)));   // zweefmoment
  const c = Math.cos(TAU * fase), c2 = Math.cos(TAU * 2 * fase);
  const rol = 0.035 * Math.sin(TAU * 2 * fase) * (1 - ren * 0.5);
  p.wortel[1] = H - been.heup;
  p.wortel[2] = 0;
  zet(p, BOT.bekken, 0, -0.08 * c * (1 + 0.4 * ren), rol);
  zetBeen(p, -1, been, H, _L, 0, -0.06, rol);
  zetBeen(p, 1, been, H, _R, 0, 0.06, rol);
  // romp: voorover bij rennen, schouders draaien tegen het bekken in
  const voor = lerp(0.05, 0.2, ren) * Math.min(1, v / 1.2);
  zet(p, BOT.romp, -voor + 0.012 * c2, 0.17 * c * (1 + 0.4 * ren), -rol * 0.8);
  zet(p, BOT.hoofd, voor * 0.75, -0.09 * c * (1 + 0.4 * ren), rol * 0.3);
  // armen zwaaien tegen de benen in; ellebogen gebogen, bij rennen pompend
  const A = lerp(0.3, 0.8, ren) * Math.min(1, 0.35 + v / 2.5);
  const arm = (kant, zwaai) => {
    const b = kant < 0 ? BOT.bovenarmL : BOT.bovenarmR;
    zet(p, b, zwaai + voor * 0.4, 0, kant * (0.07 + 0.05 * ren));
    zet(p, b + 2, lerp(0.22, 1.45, ren) + Math.max(0, zwaai) * lerp(0.45, 0.25, ren), 0, 0);
    zet(p, b + 4, 0.12, kant * 0.5, -kant * 0.05);
  };
  arm(-1, -A * c); arm(1, A * c);
  p.voet[0].f = _L.f; p.voet[0].y = _L.y; p.voet[0].p = _L.p; p.voet[0].steun = _L.steun;
  p.voet[1].f = _R.f; p.voet[1].y = _R.y; p.voet[1].p = _R.p; p.voet[1].steun = _R.steun;
  return p;
}

// staan: gewicht op één been (kant +1 rechts), heup aan de standkant hoger, schouders er tegenin, kin iets omhoog; ademen.
// houding uit het model: 'los' (standaard), 'breed' (wijd, armen iets van het lijf), 'recht' (symmetrisch).
const _S = { f: 0, y: ENKEL_H, p: 0 }, _V = { f: 0, y: ENKEL_H, p: 0 };
export function staan(p, t, been, { kant = 1, houding = 'los' } = {}) {
  wisPose(p);
  const adem = Math.sin(TAU * t / 3.8), zwaai = Math.sin(TAU * t / 7.3);
  const los = houding === 'los' ? 1 : 0, breed = houding === 'breed' ? 1 : 0;
  const schuif = kant * (0.032 * los + 0.004 * zwaai), rol = kant * 0.065 * los;
  const hx = been.heupX;
  // voeten: standvoet onder het lichaam, de vrije voet iets naar voren en opzij
  const standX = kant * hx * 0.6, vrijX = -kant * (hx + 0.07 + 0.05 * breed);   // voeten in modelruimte
  _S.f = 0.0; _S.y = ENKEL_H; _S.p = 0;
  _V.f = 0.07 * los + 0.02 * breed; _V.y = ENKEL_H; _V.p = 0;
  const hS = been.heup + Math.sin(rol) * hx, hV = been.heup - Math.sin(rol) * hx;
  const dS = standX - (kant * hx + schuif), dV = vrijX - (-kant * hx + schuif);   // t.o.v. het (verschoven) heupgewricht
  let H = been.heup - 0.008 - 0.02 * breed;
  H = Math.min(H, _S.y + Math.sqrt(Math.max(0, Math.pow((been.L1 + been.L2) * 0.999, 2) - dS * dS)) - (hS - been.heup));
  p.wortel[0] = schuif; p.wortel[1] = H - been.heup + 0.0025 * adem;
  zet(p, BOT.bekken, 0, -kant * 0.07 * los, rol);
  const hoogS = H + (hS - been.heup), hoogV = H + (hV - been.heup);
  if (kant > 0) { zetBeen(p, 1, been, hoogS, _S, dS, 0.05, rol); zetBeen(p, -1, been, hoogV, _V, dV, -0.22 * los - 0.1 * breed, rol); }
  else { zetBeen(p, -1, been, hoogS, _S, dS, -0.05, rol); zetBeen(p, 1, been, hoogV, _V, dV, 0.22 * los + 0.1 * breed, rol); }
  // romp: borst iets vooruit en open, schouders tegen de heup in; ademen in de borst
  zet(p, BOT.romp, 0.035 + 0.014 * adem, kant * 0.09 * los, -rol * 1.25);
  zet(p, BOT.hoofd, 0.06 - 0.008 * adem, -kant * 0.12 * los + 0.05 * Math.sin(TAU * t / 11), rol * 0.4 + kant * 0.03 * los);
  // armen: los langs het lijf, ellebogen licht gebogen, niet slap
  for (const k of [-1, 1]) {
    const b = k < 0 ? BOT.bovenarmL : BOT.bovenarmR;
    zet(p, b, 0.05 + 0.01 * adem, k * 0.04, k * (0.12 + 0.1 * breed + 0.012 * adem) + (k === kant ? 0.03 : 0));
    zet(p, b + 2, 0.22 + 0.05 * (k === kant ? 1 : 0), 0, 0);
    zet(p, b + 4, 0.15, k * 0.55, -k * 0.08);                            // handpalm half naar achteren: hand met vorm, geen stokje
  }
  return p;
}
