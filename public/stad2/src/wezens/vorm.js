// De vorm van een 3D-persoon (04 §6.1), in code gebouwd uit de `spec` van het personagemodel: lofts van ringen langs de
// botten (gevormde romp met borst, taille en heup; armen en benen met kuit, knie en elleboog), een hoofd met kaak en kin,
// gezichtsvlakjes (ogen met iris en lichtpuntje, wenkbrauwen met richting, neus, lippen, oren), haar als schil met
// haarlijn en volume, handen met duim, schoenen met zool. Kleur per vertex: deel (huid, haar, kleding) × toon (gebakken
// licht en schaduw: kin, oksels, kruis, naden, glans). Geen dozen.
// Draait zonder THREE (Node-tests, worker). Voorkant −z, rechts +x, voeten op y = 0.
//   bouwVorm(spec, kleding, { lod: 0 | 1, modus: 'echt' | 'deel' })
//     → { pos, nrm, kleur, deel, bot (2 per vertex), gew, index, nV, nT, delen: {naam: driehoeken}, kruin, palet }
//   modus 'echt': kleur = lineaire kleur (speler, LOD0). 'deel': kleur = toon (grijs) en `deel` kiest de kleur per instance
//   (menigte); vaste kleuren (ogen, zool, hoed) staan dan in de kleur zelf met deel VAST.
import { BOT, botKoppen, maatVan, HOOFD_SCHAAL } from './skelet.js';

export const DEEL = { huid: 0, haar: 1, boven: 2, jas: 3, broek: 4, schoen: 5, vast: 6 };
const TAU = Math.PI * 2, VOOR = -Math.PI / 2;

export function lineair(hex) {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
}
const mengHex = (a, b, t) => { const x = lineair(a), y = lineair(b); return [0, 1, 2].map(i => x[i] + (y[i] - x[i]) * t); };
const klem = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sgnPow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

class Bouw {
  constructor() { this.P = []; this.T = []; this.V = []; this.Dl = []; this.B = []; this.W = []; this.I = []; this.delen = {}; this.deelNaam = 'romp'; }
  v(x, y, z, deel, toon, b1, b2 = b1, w = 1, vast = null) {
    this.P.push(x, y, z); this.T.push(toon); this.V.push(vast); this.Dl.push(deel); this.B.push(b1, b2); this.W.push(w);
    return this.P.length / 3 - 1;
  }
  // driehoek met de buitenkant van het binnenpunt af (winding vanzelf goed)
  tri(a, b, c, ix, iy, iz) {
    const P = this.P;
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * (ax - ix) + ny * (ay - iy) + nz * (az - iz) < 0) this.I.push(a, c, b); else this.I.push(a, b, c);
    this.delen[this.deelNaam] = (this.delen[this.deelNaam] || 0) + 1;
  }
}

// Ring in het vlak (u, w) rond c. θ = 0 langs +u, θ = π/2 langs +w. p > 2 maakt hem hoekiger (superellips).
// kl(θ, X, Y) → [deel, toon, vast?]; bot = [b1, b2, w]
function ring(B, c, u, w, ru, rw, n, { p = 2, fase = 0, kl, bot }) {
  const ix = [], e = 2 / p;
  for (let k = 0; k < n; k++) {
    const t = fase + (k / n) * TAU, X = sgnPow(Math.cos(t), e), Y = sgnPow(Math.sin(t), e);
    const x = c[0] + u[0] * ru * X + w[0] * rw * Y, y = c[1] + u[1] * ru * X + w[1] * rw * Y, z = c[2] + u[2] * ru * X + w[2] * rw * Y;
    const [d, toon, vast] = kl(t, X, Y, k);
    ix.push(B.v(x, y, z, d, toon, bot[0], bot[1], bot[2], vast || null));
  }
  return { ix, c };
}
function verbind(B, r0, r1) {
  const n = r0.ix.length, mx = (r0.c[0] + r1.c[0]) / 2, my = (r0.c[1] + r1.c[1]) / 2, mz = (r0.c[2] + r1.c[2]) / 2;
  for (let k = 0; k < n; k++) {
    const a = r0.ix[k], b = r0.ix[(k + 1) % n], c = r1.ix[(k + 1) % n], d = r1.ix[k];
    B.tri(a, b, c, mx, my, mz); B.tri(a, c, d, mx, my, mz);
  }
}
// kap: waaier naar een toppunt; het binnenpunt ligt aan de andere kant van de ringmidden
function kap(B, r, top, deel, toon, bot, vast = null) {
  const t = B.v(top[0], top[1], top[2], deel, toon, bot[0], bot[1], bot[2], vast);
  const ix = r.c[0] * 2 - top[0], iy = r.c[1] * 2 - top[1], iz = r.c[2] * 2 - top[2];
  const n = r.ix.length;
  for (let k = 0; k < n; k++) B.tri(r.ix[k], r.ix[(k + 1) % n], t, (ix + r.c[0]) / 2, (iy + r.c[1]) / 2, (iz + r.c[2]) / 2);
}
function buis(B, ringen, { onder = null, boven = null } = {}) {
  for (let i = 0; i + 1 < ringen.length; i++) verbind(B, ringen[i], ringen[i + 1]);
  if (onder) kap(B, ringen[0], onder.p, onder.deel, onder.toon, onder.bot, onder.vast);
  if (boven) kap(B, ringen[ringen.length - 1], boven.p, boven.deel, boven.toon, boven.bot, boven.vast);
}
// vlakje (gezicht, klep): midden c, normaal n, breedte bw, hoogte bh, kanteling r (rad, in het vlak)
function vlak(B, c, n, bw, bh, r, deel, toon, bot, vast, uit = 0.0015) {
  let ax = n[2] * 0 - n[1] * 0, ay = 0, az = 0;                              // a = n × y
  ax = -n[2]; az = n[0]; const la = Math.hypot(ax, az) || 1; ax /= la; az /= la;
  const bx = ay * n[2] - az * n[1], by = az * n[0] - ax * n[2], bz = ax * n[1] - ay * n[0];   // b = a × n
  const cr = Math.cos(r), sr = Math.sin(r);
  const A = [ax * cr + bx * sr, ay * cr + by * sr, az * cr + bz * sr], Bv = [-ax * sr + bx * cr, -ay * sr + by * cr, -az * sr + bz * cr];
  const cx = c[0] + n[0] * uit, cy = c[1] + n[1] * uit, cz = c[2] + n[2] * uit, ix = [];
  for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
    ix.push(B.v(cx + A[0] * bw / 2 * sa + Bv[0] * bh / 2 * sb, cy + A[1] * bw / 2 * sa + Bv[1] * bh / 2 * sb, cz + A[2] * bw / 2 * sa + Bv[2] * bh / 2 * sb, deel, toon, bot[0], bot[1], bot[2], vast));
  const ip = [cx - n[0] * 0.01, cy - n[1] * 0.01, cz - n[2] * 0.01];
  B.tri(ix[0], ix[1], ix[2], ...ip); B.tri(ix[0], ix[2], ix[3], ...ip);
}

export function bouwVorm(spec, kl, { lod = 0, modus = 'echt' } = {}) {
  const B = new Bouw(), M = maatVan(spec), P = M.P, Z = M.Z, Dz = M.D, s = M.s, v = M.vrouw;
  const K = botKoppen(spec), fijn = lod === 0;
  const nL = fijn ? 8 : 6, nR = fijn ? 16 : 8, nH = fijn ? 12 : 8, nS = fijn ? 8 : 6;
  const X = [1, 0, 0], Y = [0, 1, 0], Zas = [0, 0, 1];
  const ZL = Z.ledematen;
  const jas = kl.jas, boven = kl.boven, broek = kl.broek, schoen = kl.schoen;
  const vest = jas && jas.snit === 'vest', mouwJas = jas && !vest;
  const leer = jas && (jas.mat === 'leer' || jas.snit === 'leer');
  const hoodie = boven.snit === 'hoodie' && !jas;
  const langeMouw = mouwJas || ['lang', 'hoodie'].includes(boven.snit);
  const hemd = boven.snit === 'hemd';
  const vastHoed = kl.hoofd ? lineair(kl.hoofd.c) : null;
  const vastZool = lineair(schoen.zool || '#ecebe6');
  const fn = (deel, toon, vast) => () => [deel, toon, vast];

  // ---------------------------------------------------------------- romp en jas
  B.deelNaam = 'romp';
  {
    const H0 = P.heup, H1 = P.nekbasis, T = t => H0 + (H1 - H0) * t;
    const romD = mouwJas || vest ? DEEL.jas : DEEL.boven;
    const open = jas && (leer || jas.snit === 'colbert' || jas.snit === 'lang') ? 1 : 0;   // leren jack en colbert open, bomber dicht (zoals het 2D-personage)
    const lj = jas && jas.snit === 'lang';
    // ringen: [y, rx, rz, cz, p, bot1, bot2, w, fijn]
    const ringen = [
      ...(lj ? [[P.knie + 0.12, 0.2 * Z.heup, 0.15, 0.01, 2, BOT.bekken, BOT.bekken, 1, false],
        [P.kruis - 0.06, 0.185 * Z.heup, 0.135, 0.01, 2, BOT.bekken, BOT.bekken, 1, false]] : []),
      [H0 - 0.068 * s, 0.168 * Math.max(Z.taille * 1.02, Z.heup * (0.98 + 0.07 * v)) + (jas ? 0.012 : 0.004), 0.118 * Dz.taille + (jas ? 0.01 : 0.003), 0.006, 2, BOT.bekken, BOT.bekken, 1, true],
      ...(jas && jas.snit === 'bomber' ? [[H0 - 0.068 * s + 0.04, 0.166 * Math.max(Z.taille * 1.02, Z.heup * 0.98) + 0.01, 0.117 * Dz.taille + 0.008, 0.005, 2, BOT.bekken, BOT.bekken, 1, true]] : []),
      [T(0.15), 0.152 * Z.taille * (1 - 0.05 * v), 0.105 * Dz.taille, 0.0, 2.2, BOT.bekken, BOT.romp, 0.55, true],
      [T(0.42), 0.163 * Z.borst, 0.112 * Dz.borst + 0.012 * v, -0.008 - 0.012 * v, 2.3, BOT.romp, BOT.romp, 1, fijn],
      [T(0.62), 0.178 * Z.borst, 0.118 * Dz.borst + 0.022 * v, -0.014 - 0.02 * v, 2.4, BOT.romp, BOT.romp, 1, true],
      [T(0.82), 0.186 * Z.schouder, 0.1 * Dz.borst, -0.004, 2.4, BOT.romp, BOT.romp, 1, true],
      [T(0.95), 0.138 * Z.schouder, 0.074, 0.008, 2.2, BOT.romp, BOT.romp, 1, true],
    ].filter(r => r[8]);
    const rs = ringen.map(([y, rx, rz, cz, p, b1, b2, w], ri) => ring(B, [0, y, cz], X, Zas, rx, rz, nR, {
      p, fase: Math.PI / nR,
      bot: [b1, b2, w],
      kl: (t, cx, cy) => {
        const hoogte = klem((y - H0) / (H1 - H0));
        let toon = 0.84 + 0.2 * hoogte;                                    // van de heup naar de borst lichter
        if (Math.abs(cx) > 0.92) toon *= 0.9;                               // zijnaad
        if (v > 0 && ri === ringen.length - 4 && cy < -0.5) toon *= 0.86;  // schaduw onder de borst
        if (leer && hoogte > 0.45 && hoogte < 0.8 && cy < -0.3 && cx < 0) toon *= 1.16;   // glans op leer (lichtkant)
        if (jas && jas.snit === 'bomber' && ri <= 1 + (lj ? 2 : 0)) toon *= ri === (lj ? 2 : 0) ? 0.7 : 0.78;   // boord: een band van 4 cm
        let d = romD;
        const voor = Math.abs(t - (TAU + VOOR)) < 1e-6 ? 0 : Math.abs(((t - VOOR + Math.PI) % TAU + TAU) % TAU - Math.PI);
        if (hoodie && hoogte > 0.12 && hoogte < 0.36 && voor < 0.6) toon *= 0.85;   // buidelzak
        return [d, toon];
      },
    }));
    buis(B, rs, { boven: { p: [0, T(1.05), 0.012], deel: romD, toon: 0.8, bot: [BOT.romp, BOT.romp, 1] } });
    // open jas: het shirt als eigen strook op de voorkant (scherpe randen), met een donkere rits- of revers-rand
    if (jas) {
      const strook = (breedte, uit, deel, toonF, vast, tot = 0.97, vanaf = -1) => {
        let vorige = null;
        for (const r of ringen) {
          const [y, rx, rz, cz, p] = r, h = klem((y - H0) / (H1 - H0));
          if (h > tot) break;
          if (h < vanaf) continue;
          const w = typeof breedte === 'function' ? breedte(h) : breedte;
          const zx = q => cz - rz * Math.pow(1 - Math.pow(Math.min(0.98, Math.abs(q) / rx), p), 1 / p) - uit;
          const b = r[0] < H0 - 0.02 ? BOT.bekken : BOT.romp;
          const a0 = B.v(-w, y, zx(-w), deel, toonF * (0.9 + 0.12 * h), b, b, 1, vast), a1 = B.v(w, y, zx(w), deel, toonF * (0.9 + 0.12 * h), b, b, 1, vast);
          if (vorige) { const ip = [0, y, cz]; B.tri(vorige[0], vorige[1], a1, ...ip); B.tri(vorige[0], a1, a0, ...ip); }
          vorige = [a0, a1];
        }
      };
      const colbert = jas.snit === 'colbert';
      if (open) strook(colbert ? h => 0.012 + 0.07 * klem((h - 0.35) / 0.6) : 0.046, 0.003, DEEL.boven, 1, null, 0.97, 0);
      else strook(h => 0.004 + 0.03 * klem((h - 0.84) / 0.12), 0.003, DEEL.boven, 1, null, 0.97, 0.84);   // dichte jas: het shirt alleen in de hals
      if (!colbert) strook(0.0035, 0.0045, DEEL.vast, 1, leer ? [0.6, 0.58, 0.55] : [0.02, 0.02, 0.025], open ? 0.97 : 0.86, 0.08);   // rits
    }
    // kraag van de jas
    if (mouwJas) {
      const c0 = ring(B, [0, T(0.95), 0.02], X, Zas, 0.088, 0.078, nS, { bot: [BOT.romp, BOT.romp, 1], kl: fn(DEEL.jas, 0.86) });
      const c1 = ring(B, [0, T(1.05), 0.03], X, Zas, 0.084, 0.072, nS, { bot: [BOT.romp, BOT.hoofd, 0.8], kl: fn(DEEL.jas, leer ? 1.05 : 0.95) });
      verbind(B, c0, c1);
    }
    // capuchon van de hoodie op de rug
    if (hoodie && fijn) {
      const h = [[T(0.9), 0.085, 0.04, 0.085], [T(1.0), 0.1, 0.055, 0.095], [T(1.12), 0.08, 0.045, 0.085]]
        .map(([y, rx, rz, cz]) => ring(B, [0, y, cz], X, Zas, rx, rz, nS, { bot: [BOT.romp, BOT.romp, 1], kl: fn(DEEL.boven, 0.9) }));
      buis(B, h, { boven: { p: [0, T(1.17), 0.08], deel: DEEL.boven, toon: 0.95, bot: [BOT.romp, BOT.romp, 1] }, onder: { p: [0, T(0.86), 0.08], deel: DEEL.boven, toon: 0.8, bot: [BOT.romp, BOT.romp, 1] } });
      for (const f of [-1, 1]) vlak(B, [f * 0.035, T(0.78), -0.128 * Dz.borst - 0.02], [0, 0, -1], 0.008, 0.07, 0, DEEL.vast, 1, [BOT.romp, BOT.romp, 1], lineair('#ecebe6'), 0.004);
    }
    if (kl.ketting && fijn) {
      const k0 = ring(B, [0, T(0.99), 0.0], X, Zas, 0.062, 0.064, nS, { bot: [BOT.romp, BOT.romp, 1], kl: fn(DEEL.vast, 1, lineair(kl.ketting.c)) });
      const k1 = ring(B, [0, T(0.99) - 0.012, -0.004], X, Zas, 0.064, 0.068, nS, { bot: [BOT.romp, BOT.romp, 1], kl: fn(DEEL.vast, 0.8, lineair(kl.ketting.c)) });
      verbind(B, k0, k1);
    }
  }

  // ---------------------------------------------------------------- heup en broek (of rok)
  B.deelNaam = 'heup';
  {
    const rok = broek.snit === 'rok';
    const hr = [
      [P.kruis, 0.138 * Z.heup, 0.098, 0.004],
      [P.kruis + 0.06, 0.172 * Z.heup * (1 + 0.04 * v), 0.112 * Dz.heup, 0.008],
      [P.heup + 0.0, 0.158 * Z.heup, 0.104 * Dz.heup, 0.004],
      [P.heup + 0.1, 0.138 * Z.taille, 0.095 * Dz.taille, 0.0],
    ].filter((r, i) => fijn || i !== 2).map(([y, rx, rz, cz], i) => ring(B, [0, y, cz], X, Zas, rx, rz, fijn ? 12 : 8, {
      bot: [BOT.bekken, BOT.bekken, 1], kl: (t, cx, cy) => [DEEL.broek, (i === 0 ? 0.62 : 0.88) * (Math.abs(cx) > 0.9 ? 0.9 : 1) * (cy > 0.6 && i === 0 ? 0.85 : 1)],
    }));
    buis(B, hr, { onder: { p: [0, P.kruis - 0.03, 0.004], deel: DEEL.broek, toon: 0.5, bot: [BOT.bekken, BOT.bekken, 1] } });
    if (rok) {
      const rr = [[P.heup + 0.05, 0.17, 0.115], [P.kruis, 0.2, 0.14], [P.knie + 0.04, 0.215, 0.155]]
        .map(([y, rx, rz], i) => ring(B, [0, y, 0.01], X, Zas, rx * Z.heup, rz, nR, { bot: [BOT.bekken, BOT.bekken, 1], kl: (t, cx) => [DEEL.broek, (0.95 - 0.12 * i) * (Math.abs(cx) > 0.9 ? 0.9 : 1)] }));
      buis(B, rr);
    }
  }

  // ---------------------------------------------------------------- benen
  B.deelNaam = 'benen';
  for (const f of [-1, 1]) {
    const kant = f < 0 ? 'L' : 'R', bb = BOT['bovenbeen' + kant], ob = BOT['onderbeen' + kant];
    const hx = K[bb][0], kx = K[ob][0], ex = K[BOT['voet' + kant]][0];
    const kort = broek.snit === 'kort', rok = broek.snit === 'rok', jog = broek.snit === 'jogging', pantalon = broek.snit === 'pantalon';
    const bw = (jog ? 1.08 : pantalon ? 1.04 : 1) * ZL;
    // [y, rx, rz, cz, b1, b2, w, fijn, ophuid]
    const lijst = [
      [P.heup + 0.03, 0.092 + 0.006 * v, 0.098, 0.005, bb, BOT.bekken, 0.7, true, 0],
      [P.heup - 0.1, 0.087 + 0.008 * v, 0.09, 0.0, bb, bb, 1, true, 0],
      [P.knie + 0.2, 0.074 + 0.004 * v, 0.078, -0.003, bb, bb, 1, fijn, 0],
      [P.knie + 0.07, 0.06, 0.064, -0.004, bb, bb, 1, true, 0],
      [P.knie, 0.055, 0.06, -0.008, bb, ob, 0.5, fijn, 1],
      [P.knie - 0.08, 0.056, 0.062, 0.008, ob, ob, 1, true, 1],
      [P.knie - 0.17, 0.057, 0.063, 0.012, ob, ob, 1, fijn, 1],
      [P.enkel + 0.14, 0.045, 0.048, 0.004, ob, ob, 1, true, 1],
      [P.enkel + 0.035, jog ? 0.04 : 0.052, jog ? 0.043 : 0.056, 0.002, ob, ob, 1, true, 1],
    ].filter(r => r[7]);
    const huid = r => (kort && r[8]) || rok;
    const rs = lijst.map((r) => {
      const [y, rx, rz, cz, b1, b2, w] = r, t01 = (y - P.knie) / (P.heup - P.knie);
      const x = y > P.knie ? lerp(kx, hx, klem(t01)) : lerp(ex, kx, klem((y - P.enkel) / (P.knie - P.enkel)));
      const isHuid = huid(r), schaal = isHuid ? 0.92 : bw;
      return ring(B, [x, y, cz], X, Zas, rx * schaal, rz * schaal, nL, {
        bot: [b1, b2, w],
        kl: (t, cx, cy) => {
          const binnen = cx * f < -0.4;                                      // binnenkant van het been: in de schaduw
          let toon = 0.92 * (binnen ? 0.86 : 1);
          if (!isHuid) {
            if (cx * f > 0.9) toon *= 0.8;                                    // buitennaad (stiksel)
            if (broek.snit === 'jeans' && cy < -0.6 && y > P.knie) toon *= 1.1;   // denim lichter op de dij
            if (Math.abs(y - P.knie) < 0.01 && cy > 0.5) toon *= 0.85;        // plooi achter de knie
            if (pantalon && cy < -0.85) toon *= 1.08;                          // vouw
          }
          return [isHuid ? DEEL.huid : DEEL.broek, toon];
        },
      });
    });
    buis(B, rs, { onder: { p: [ex, P.enkel + 0.02, 0.002], deel: huid(lijst[lijst.length - 1]) ? DEEL.huid : DEEL.broek, toon: 0.6, bot: [ob, ob, 1] } });
  }

  // ---------------------------------------------------------------- armen en handen
  B.deelNaam = 'armen';
  for (const f of [-1, 1]) {
    const kant = f < 0 ? 'L' : 'R', ba = BOT['bovenarm' + kant], oa = BOT['onderarm' + kant], hb = BOT['hand' + kant];
    const S = K[ba], E = K[oa], W = K[hb];
    const dik = (mouwJas ? 0.013 : langeMouw ? 0.004 : 0) + (leer ? 0.002 : 0);
    const mouwTot = mouwJas || langeMouw ? 2 : hemd ? -1 : 0.5;            // tot waar de mouw loopt (a op de bovenarm, 2 = pols)
    const mouwD = mouwJas ? DEEL.jas : DEEL.boven;
    const pnt = (a) => a <= 1 ? [lerp(S[0], E[0], a) + (a < 0.2 ? f * 0.012 * (1 - a / 0.2) : 0), lerp(S[1], E[1], a), lerp(S[2], E[2], a)]
      : [lerp(E[0], W[0], a - 1), lerp(E[1], W[1], a - 1), lerp(E[2], W[2], a - 1)];
    // [a (0..1 boven, 1..2 onder), rx, rz, b1, b2, w, fijn]
    let lijst = [
      [-0.09, 0.034, 0.044, ba, BOT.romp, 0.8, true],
      [-0.01, 0.054, 0.058, ba, ba, 1, true],
      [0.12, 0.059, 0.06, ba, ba, 1, fijn],
      [0.45, 0.051, 0.054, ba, ba, 1, fijn],
      [0.85, 0.045, 0.047, ba, ba, 1, true],
      [1.0, 0.042, 0.045, ba, oa, 0.5, fijn],
      [1.25, 0.045, 0.047, oa, oa, 1, true],
      [1.65, 0.038, 0.04, oa, oa, 1, fijn],
      [1.96, 0.031, 0.034, oa, hb, 0.85, true],
    ].filter(r => r[6]);
    // de mouwzoom: twee ringen op dezelfde plek (stof iets dikker, dan huid) geven een rand
    const rs = [];
    const maak = (r, isMouw, extra = 0, toonF = 1) => {
      const [a, rx, rz, b1, b2, w] = r, c = pnt(a), ZLf = ZL * (1 + 0.04 * (1 - v));
      return ring(B, c, X, Zas, (rx * ZLf + (isMouw ? dik + extra : 0)), (rz * ZLf + (isMouw ? dik + extra : 0)), nL, {
        bot: [b1, b2, w],
        kl: (t, cx, cy) => {
          let toon = 0.94;
          if (cx * f < -0.5) toon *= 0.84;                                    // binnenkant arm, oksel
          if (a < 0.2 && cy > 0.3) toon *= 0.9;
          if (isMouw && Math.abs(a - 1) < 0.05 && cy < -0.2) toon *= 0.86;   // plooi in de elleboog
          if (isMouw && leer && a < 0.6 && cx * f > 0.3) toon *= 1.14;
          return [isMouw ? mouwD : DEEL.huid, toon * toonF];
        },
      });
    };
    for (const r of lijst) {
      const isMouw = r[0] <= mouwTot;
      const vorige = rs.length ? rs[rs.length - 1] : null;
      if (vorige && vorige.mouw && !isMouw) {                               // zoom: mouw eindigt tussen vorige en deze ring
        const a = Math.min(r[0] - 0.02, mouwTot), tussen = [a, r[1] * 1.04, r[2] * 1.04, r[3], r[4], r[5]];
        const z1 = maak(tussen, true, 0.006, 0.82); z1.mouw = true; rs.push(z1);
        const z2 = maak(tussen, false); z2.mouw = false; rs.push(z2);
      }
      if (isMouw && mouwJas && r[0] > 1.9) {                                // manchet van de jas
        const m = maak([1.82, r[1] * 1.08, r[2] * 1.08, r[3], r[4], r[5]], true, 0.006, 0.78); m.mouw = true; rs.push(m);
      }
      const ri = maak(r, isMouw); ri.mouw = isMouw; rs.push(ri);
    }
    // schouderkop: een koepel naar de nek toe, zodat de schouder rond is en niet open
    const top = rs[0], sk = mouwTot >= 0 ? mouwD : DEEL.huid;
    kap(B, top, [S[0] - f * 0.05, S[1] + 0.045, S[2] + 0.004], sk, 0.98, [BOT.romp, ba, 0.6]);
    buis(B, rs);
    // horloge om de linkerpols
    if (kl.horloge && f < 0 && fijn) {
      const w0 = maak([1.9, 0.034, 0.037, oa, oa, 1], false), w1 = maak([1.86, 0.034, 0.037, oa, oa, 1], false);
      for (const r of [w0, w1]) for (const i of r.ix) { B.Dl[i] = DEEL.vast; B.V[i] = lineair(kl.horloge.c); B.P[i * 3] += 0; }
      // iets dikker
      for (const r of [w0, w1]) for (const i of r.ix) { const dx = B.P[i * 3] - r.c[0], dz = B.P[i * 3 + 2] - r.c[2]; B.P[i * 3] += dx * 0.18; B.P[i * 3 + 2] += dz * 0.18; }
      verbind(B, w0, w1);
    }
    // hand: plat, de vingers iets naar voren gekruld; duim naar voren
    B.deelNaam = 'handen';
    {
      const hl = 0.19 * s * (1 - 0.07 * v), hs = (0.96 + 0.06 * (ZL - 1)) * (1 - 0.06 * v);
      const hand = [
        [0.0, 0.026, 0.036, 0.003, 0, hb, oa, 0.75, true],
        [0.24, 0.031, 0.05, -0.002, 0, hb, hb, 1, fijn],
        [0.5, 0.028, 0.051, -0.006, 0, hb, hb, 1, fijn],
        [0.74, 0.023, 0.044, -0.016, -0.004, hb, hb, 1, true],
      ].filter(r => r[8]).map(([t, rx, rz, cz, inx, b1, b2, w]) =>
        ring(B, [W[0] + f * inx, W[1] - 0.005 - t * hl, W[2] + cz], X, Zas, rx * hs, rz * hs, fijn ? 8 : 6, { bot: [b1, b2, w], kl: (q, cx) => [DEEL.huid, cx * f < -0.5 ? 0.86 : 0.97] }));
      buis(B, hand, { boven: { p: [W[0] - f * 0.006, W[1] - 0.005 - hl * 0.95, W[2] - 0.026], deel: DEEL.huid, toon: 0.9, bot: [hb, hb, 1] } });
      if (fijn) {
        const d = [[W[1] - 0.03, -0.026, 0.013, 0], [W[1] - 0.06, -0.04, 0.011, 0.004], [W[1] - 0.085, -0.048, 0.009, 0.007]]
          .map(([y, z, r, ix]) => ring(B, [W[0] - f * (0.012 + ix), y, W[2] + z], X, Zas, r, r, 5, { bot: [hb, hb, 1], kl: fn(DEEL.huid, 0.92) }));
        buis(B, d, { boven: { p: [W[0] - f * 0.02, W[1] - 0.1, W[2] - 0.05], deel: DEEL.huid, toon: 0.9, bot: [hb, hb, 1] } });
      }
    }
    B.deelNaam = 'armen';
  }

  // ---------------------------------------------------------------- nek
  B.deelNaam = 'hoofd';
  const kin = P.kruin - (P.kruin - P.kin) * HOOFD_SCHAAL, hoofdH = P.kruin - kin, hb = M.hoofdB;
  {
    const nr = [[P.nekbasis - 0.05, 0.054, 0.056, 0.012, BOT.romp, BOT.hoofd, 0.7], [P.nekbasis + 0.03, 0.05, 0.052, 0.012, BOT.hoofd, BOT.romp, 0.7],
      [kin + 0.012, 0.047, 0.05, 0.018, BOT.hoofd, BOT.hoofd, 1]]
      .map(([y, rx, rz, cz, b1, b2, w]) => ring(B, [0, y, cz], X, Zas, rx * (0.93 + 0.07 * Z.schouder) * (1 - 0.1 * v), rz * (1 - 0.08 * v), nS, { bot: [b1, b2, w], kl: (t, cx, cy) => [DEEL.huid, cy < -0.3 ? 0.74 : 0.86] }));
    buis(B, nr);
  }

  // ---------------------------------------------------------------- hoofd
  const g = spec.gezicht;
  const vormF = { ovaal: [1, 1, 2.1], rond: [1.05, 1.06, 2.0], hoekig: [1.02, 1.08, 2.7], lang: [0.94, 0.96, 2.1], hart: [1.03, 0.9, 2.1], peer: [0.98, 1.1, 2.3] }[g.vorm] || [1, 1, 2.1];
  const kaakF = { smal: 0.92, gewoon: 1, breed: 1.1 }[g.kaak] || 1;
  // [f, rx, rz, cz]: f = 0 kin, 1 kruin
  const KOP = [
    [0.0, g.kin === 'spits' ? 0.02 : 0.027, 0.028, -0.066],
    [0.09, 0.05, 0.056, -0.044],
    [0.23, 0.064, 0.08, -0.022],
    [0.4, 0.072, 0.094, -0.01],
    [0.57, 0.076, 0.098, -0.004],
    [0.74, 0.075, 0.096, 0.0],
    [0.88, 0.064, 0.083, 0.004],
    [0.965, 0.04, 0.056, 0.006],
  ].map(([f, rx, rz, cz]) => {
    let sx = hb * (f < 0.45 ? lerp(vormF[1] * kaakF, vormF[0], klem(f / 0.45)) : vormF[0]);
    if (v > 0 && f < 0.3) sx *= 1 - 0.06 * v;
    return { f, y: kin + f * hoofdH, rx: rx * sx, rz: rz * hb * (f > 0.5 ? 1.02 : 1), cz: cz * hb, p: f < 0.45 ? vormF[2] : 2.05 };
  });
  const kopOp = f => {                                                       // ring op hoogte f (lineair tussen de ringen)
    let i = 0; while (i < KOP.length - 2 && KOP[i + 1].f < f) i++;
    const a = KOP[i], b = KOP[i + 1], t = klem((f - a.f) / (b.f - a.f));
    return { y: kin + f * hoofdH, rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t), cz: lerp(a.cz, b.cz, t), p: lerp(a.p, b.p, t) };
  };
  // punt op het gezicht (voorkant) bij hoogte f en x, met de normaal
  const opp = (f, x) => {
    const r = kopOp(f), q = Math.min(0.98, Math.abs(x) / r.rx);
    const z = r.cz - r.rz * Math.pow(1 - Math.pow(q, r.p), 1 / r.p);
    const nx = x / (r.rx * r.rx), nz = (z - r.cz) / (r.rz * r.rz), l = Math.hypot(nx, nz);
    return { p: [x, r.y, z], n: [nx / l, 0, nz / l] };
  };
  const baard = spec.haar.baard, baardKleur = spec.haar.baardKleur.b, haarKleur = spec.haar.kleur.b;
  const volBaard = ['kortebaard', 'volle-baard', 'lange-baard', 'kaakbaard'].includes(baard);
  const stoppels = baard === 'stoppels-licht' ? 0.86 : baard === 'stoppels-zwaar' ? 0.74 : 1;
  const sik = ['sik', 'kinbaardje', 'hoefijzer'].includes(baard);
  {
    const vrij = fijn ? KOP : KOP.filter((r, i) => i !== 2 && i !== 6);
    const rs = vrij.map(r => ring(B, [0, r.y, r.cz], X, Zas, r.rx, r.rz, nH, {
      p: r.p, bot: [BOT.hoofd, BOT.hoofd, 1],
      kl: (t, cx, cy) => {
        let toon = r.f < 0.1 ? 0.8 : 0.97;
        if (cy > 0.2 && r.f < 0.3) toon *= 0.88;                             // onder de kaak naar de nek
        let d = DEEL.huid, vast = null;
        const onderGezicht = r.f < 0.32 && cy < 0.45;
        if (onderGezicht && stoppels < 1) toon *= stoppels;
        if (onderGezicht && volBaard && (baard !== 'kaakbaard' || Math.abs(cx) > 0.35 || r.f < 0.12)) {
          d = DEEL.vast; vast = lineair(baardKleur); toon = 0.9;
          if (modus === 'deel') { d = DEEL.haar; vast = null; }
        }
        if (sik && r.f < 0.16 && cy < -0.6) { d = modus === 'deel' ? DEEL.haar : DEEL.vast; vast = modus === 'deel' ? null : lineair(baardKleur); toon = 0.9; }
        if (spec.lijf.leeftijd >= 2 && r.f > 0.5 && r.f < 0.6 && cy < -0.5) toon *= 0.95;
        return [d, toon, vast];
      },
    }));
    buis(B, rs, {
      onder: { p: [0, kin - 0.008, -0.058 * hb], deel: volBaard || sik ? (modus === 'deel' ? DEEL.haar : DEEL.vast) : DEEL.huid, toon: 0.8, bot: [BOT.hoofd, BOT.hoofd, 1], vast: volBaard || sik ? (modus === 'deel' ? null : lineair(baardKleur)) : null },
      boven: { p: [0, P.kruin, 0.006], deel: DEEL.huid, toon: 0.98, bot: [BOT.hoofd, BOT.hoofd, 1] },
    });
    // volle baard: een schil om de kaak
    if (fijn && ['volle-baard', 'lange-baard'].includes(baard)) {
      const br = [[-0.06, 0.03, 0.03, -0.075], [0.06, 0.055, 0.065, -0.05], [0.24, 0.07, 0.088, -0.022]]
        .map(([f, rx, rz, cz]) => ring(B, [0, kin + f * hoofdH - (baard === 'lange-baard' && f < 0 ? 0.04 : 0), cz * hb], X, Zas, rx * hb, rz * hb, nS, { bot: [BOT.hoofd, BOT.hoofd, 1], kl: fn(DEEL.vast, 0.85, lineair(baardKleur)) }));
      buis(B, br, { onder: { p: [0, kin - 0.03 - (baard === 'lange-baard' ? 0.05 : 0), -0.07 * hb], deel: DEEL.vast, toon: 0.7, bot: [BOT.hoofd, BOT.hoofd, 1], vast: lineair(baardKleur) } });
    }
  }

  // ---------------------------------------------------------------- gezicht
  B.deelNaam = 'gezicht';
  {
    const hoofdBot = [BOT.hoofd, BOT.hoofd, 1];
    const oogX = 0.031 * hb * ({ dicht: 0.92, gewoon: 1, wijd: 1.08 }[g.oogAfstand] || 1);
    const oogF = 0.555, brauwF = 0.665;
    const huid = spec.huid, irisC = lineair(g.oog.c), donker = lineair(huid.l), wit = lineair('#efe9e2');
    const brauwC = (() => { const hc = spec.haar.natuur.b; const l = lineair(hc); const lum = l[0] * 0.3 + l[1] * 0.59 + l[2] * 0.11; return lum > 0.25 ? mengHex(hc, '#2a1d14', 0.55) : l; })();
    const lipC = lineair(g.lip.c);
    const uit = g.uitstraling;
    // ogen
    for (const f of [-1, 1]) {
      const o = opp(oogF, f * oogX);
      if (fijn) {
        const hoek = ({ opgetrokken: 0.12, hangend: -0.12 }[g.ogenVorm] || 0) * f;
        const hoog = g.ogenVorm === 'smal' ? 0.009 : g.ogenVorm === 'rond' ? 0.015 : 0.012;
        vlak(B, o.p, o.n, 0.025, hoog, hoek, DEEL.vast, 1, hoofdBot, wit, 0.0012);
        const ip = [o.p[0] - f * 0.0025, o.p[1] - 0.0005, o.p[2]];
        vlak(B, ip, o.n, 0.0115, Math.min(hoog, 0.0125), 0, DEEL.vast, 1, hoofdBot, irisC.map(c => c * 0.75), 0.0024);
        vlak(B, ip, o.n, 0.0055, 0.006, 0, DEEL.vast, 1, hoofdBot, [0.012, 0.01, 0.01], 0.0031);
        vlak(B, [ip[0] - 0.0025, ip[1] + 0.0028, ip[2]], o.n, 0.003, 0.003, 0, DEEL.vast, 1, hoofdBot, [0.95, 0.95, 0.95], 0.0036);   // lichtpuntje
        // bovenooglid: donkere lijn met een richting (koel: iets zwaar)
        vlak(B, [o.p[0], o.p[1] + hoog * 0.5, o.p[2]], o.n, 0.028, uit === 'koel' ? 0.0055 : 0.004, hoek - f * 0.06, DEEL.vast, 1, hoofdBot, donker, 0.0034);
        if (g.makeup.liner || spec.lijf.figuur === 'v') vlak(B, [o.p[0] + f * 0.013, o.p[1] + hoog * 0.55, o.p[2] + 0.004], o.n, 0.008, 0.003, f * 0.4, DEEL.vast, 1, hoofdBot, [0.02, 0.015, 0.015], 0.0034);
      } else {
        vlak(B, o.p, o.n, 0.018, 0.011, 0, DEEL.vast, 1, hoofdBot, [0.05, 0.035, 0.03], 0.0015);
      }
      // wenkbrauw met richting: koel en nors laag aan de binnenkant
      const b = opp(brauwF, f * oogX * 1.03);
      const kant = { koel: 0.2, nors: 0.3, rustig: 0.08, vrolijk: -0.1 }[uit] ?? 0.08;
      const dik = ({ dun: 0.0045, gewoon: 0.0065, dik: 0.009 }[g.brauwDikte] || 0.0065) * (fijn ? 1 : 1.4);
      vlak(B, b.p, b.n, 0.032, dik, f * kant, DEEL.vast, 1, hoofdBot, brauwC, 0.003);
    }
    if (fijn) {
      // neus: een wigje met platte vlakken; neusgaten in de schaduw
      const nl = ({ lang: 1.15, haak: 1.1, stomp: 0.85, breed: 1, smal: 0.95, recht: 1 }[g.neus] || 1);
      const nb = ({ breed: 1.3, smal: 0.8 }[g.neus] || 1) * hb;
      const top = opp(0.55, 0), lo = opp(0.4, -0.015 * nb), ro = opp(0.4, 0.015 * nb), mid = opp(0.43, 0);
      const tip = [0, mid.p[1] - 0.003, mid.p[2] - 0.024 * nl];
      const vv = (p, toon) => B.v(p[0], p[1], p[2], DEEL.huid, toon, BOT.hoofd, BOT.hoofd, 1);
      const ip = [0, mid.p[1], mid.p[2] + 0.03];
      B.tri(vv(tip, 0.92), vv(top.p, 0.92), vv(lo.p, 0.92), ...ip);        // linkerflank
      B.tri(vv(tip, 1.02), vv(ro.p, 1.02), vv(top.p, 1.02), ...ip);       // rechterflank (lichtkant)
      B.tri(vv(tip, 0.55), vv(lo.p, 0.55), vv(ro.p, 0.55), ...ip);        // onderkant
      // mond: bovenlip, onderlip en de lijn ertussen; een mondhoek iets op (licht zelfvoldaan)
      const mb = ({ breed: 1.15, smal: 0.85, klein: 0.8 }[g.mond] || 1) * hb, lv = ({ dun: 0.75, vol: 1.3 }[g.lippen] || 1);
      const m = opp(0.285, 0), schuin = uit === 'vrolijk' ? 0.02 : -0.07;
      vlak(B, [m.p[0], m.p[1] + 0.0045 * lv, m.p[2]], m.n, 0.033 * mb, 0.006 * lv, schuin, DEEL.vast, 1, hoofdBot, lipC.map(c => c * 0.78), 0.0016);
      vlak(B, [m.p[0], m.p[1] - 0.005 * lv, m.p[2]], m.n, 0.027 * mb, 0.0075 * lv, schuin, DEEL.vast, 1, hoofdBot, lipC, 0.0018);
      vlak(B, [m.p[0], m.p[1] + 0.0003, m.p[2]], m.n, 0.034 * mb, 0.0022, schuin, DEEL.vast, 1, hoofdBot, lineair(huid.d).map(c => c * 0.55), 0.0026);
      if (['snor', 'potloodsnor', 'hoefijzer', 'kortebaard', 'volle-baard', 'lange-baard', 'kaakbaard'].includes(baard))
        vlak(B, [m.p[0], m.p[1] + 0.013, m.p[2]], m.n, 0.04 * mb, baard === 'potloodsnor' ? 0.004 : 0.01, schuin, DEEL.vast, 1, hoofdBot, lineair(baardKleur), 0.0028);
      // oren
      for (const f of [-1, 1]) {
        const r = kopOp(0.47), x = f * r.rx * 0.97, oz = r.cz + 0.012, groot = ({ groot: 1.2, afstaand: 1.1, klein: 0.85 }[g.oren] || 1);
        const rand = [[0.026, -0.01], [0.022, 0.012], [-0.004, 0.017], [-0.026, 0.006], [-0.02, -0.008]].map(([dy, dz]) => B.v(x, r.y + dy * groot, oz + dz * groot, DEEL.huid, 0.86, BOT.hoofd, BOT.hoofd, 1));
        const mid2 = B.v(x + f * 0.013 * (g.oren === 'afstaand' ? 1.5 : 1), r.y + 0.002, oz + 0.008, DEEL.huid, 0.78, BOT.hoofd, BOT.hoofd, 1);
        for (let i = 0; i < rand.length; i++) B.tri(rand[i], rand[(i + 1) % rand.length], mid2, x - f * 0.03, r.y, oz);
      }
    }
  }

  // ---------------------------------------------------------------- haar en hoofddeksel
  B.deelNaam = 'haar';
  bouwHaar(B, spec, kl, { kopOp, kin, hoofdH, hb, P, fijn, nH, vastHoed, modus, s });

  // ---------------------------------------------------------------- schoenen
  B.deelNaam = 'schoenen';
  for (const f of [-1, 1]) {
    const kant = f < 0 ? 'L' : 'R', vb = BOT['voet' + kant], ob = BOT['onderbeen' + kant];
    const A = K[vb], sl = s * (1 - 0.07 * v), sw = (1 - 0.1 * v);
    const soort = schoen.snit;
    const prof = soort === 'kist'
      ? [[0.062, 0.042, 0.07, 0.072, 1], [0.02, 0.05, 0.1, 0.1, 1], [-0.03, 0.05, 0.06, 0.064, 0], [-0.1, 0.052, 0.044, 0.048, 1], [-0.16, 0.048, 0.035, 0.038, 0], [-0.195, 0.04, 0.026, 0.03, 1]]
      : soort === 'net'
        ? [[0.058, 0.036, 0.045, 0.048, 1], [0.025, 0.042, 0.055, 0.058, 1], [-0.04, 0.044, 0.04, 0.043, 0], [-0.11, 0.043, 0.03, 0.033, 1], [-0.17, 0.035, 0.02, 0.023, 0], [-0.205, 0.022, 0.014, 0.018, 1]]
        : [[0.064, 0.042, 0.05, 0.053, 1], [0.025, 0.048, 0.066, 0.07, 1], [-0.03, 0.051, 0.056, 0.06, 0], [-0.09, 0.053, 0.043, 0.047, 1], [-0.15, 0.05, 0.033, 0.037, 0], [-0.19, 0.042, 0.024, 0.028, 1]];
    const lijst = prof.filter(r => fijn || r[4]);
    const rs = lijst.map(([z, rx, ry, cy], i) => ring(B, [A[0] + f * 0.004, cy, z * sl], X, Y, rx * sw, ry, nS, {
      fase: Math.PI / nS,
      bot: i < 2 ? [vb, ob, i === 1 ? 0.7 : 0.85] : [vb, vb, 1],
      kl: (t, cx, cy2) => {
        if (cy2 < -0.55) return [DEEL.vast, soort === 'sneaker' ? 1 : 0.9, vastZool];          // zool
        let toon = 0.95;
        if (cy2 > 0.7 && i >= 2 && i <= 3) toon *= 0.8;                    // veters
        if (cx * f < -0.5) toon *= 0.88;
        if (soort === 'net' && cy2 > 0.3 && cx * f > 0) toon *= 1.15;      // glans op leer
        return [DEEL.schoen, toon];
      },
    }));
    // de ringen staan in vlakken loodrecht op z: het toppunt (neus) ligt naar voren
    const last = lijst[lijst.length - 1];
    buis(B, rs, {
      boven: { p: [A[0] + f * 0.004, last[3] - 0.004, (last[0] - 0.018) * sl], deel: DEEL.schoen, toon: 0.95, bot: [vb, vb, 1] },
      onder: { p: [A[0] + f * 0.004, lijst[0][3] + 0.004, (lijst[0][0] + 0.012) * sl], deel: DEEL.schoen, toon: 0.85, bot: [vb, ob, 0.85] },
    });
  }

  return afwerken(B, spec, kl, modus);
}

// ---------------------------------------------------------------- haar
function bouwHaar(B, spec, kl, o) {
  const { kopOp, kin, hoofdH, hb, P, fijn, nH, vastHoed, modus } = o;
  const ks = spec.haar.kapsel, tex = spec.haar.textuur, H = BOT.hoofd, hBot = [H, H, 1];
  const hoed = kl.hoofd;
  const krul = tex === 'krullend' || tex === 'kroes';
  // [dikte, hlVoor, hlZij, hlAchter, top (1 = dicht), volume vooraan, fade]
  const T = {
    kaal: null, millimeter: [0.004, 0.8, 0.63, 0.3, 1, 0, 0], kalend: [0.006, 0.86, 0.6, 0.28, 0.78, 0, 0],
    fade: [0.014, 0.8, 0.66, 0.36, 1, 0.006, 1], 'kort-klassiek': [0.016, 0.79, 0.62, 0.3, 1, 0.012, 0],
    zijscheiding: [0.017, 0.79, 0.62, 0.3, 1, 0.014, 0], kuif: [0.018, 0.79, 0.63, 0.3, 1, 0.035, 0.6],
    undercut: [0.02, 0.8, 0.7, 0.4, 1, 0.02, 1], 'krullen-kort': [0.024, 0.78, 0.6, 0.3, 1, 0.012, 0],
    'kort-natuurlijk': [0.02, 0.79, 0.6, 0.3, 1, 0.006, 0], hanenkam: [0.006, 0.8, 0.66, 0.34, 1, 0, 0],
    bob: [0.024, 0.78, 0.55, 0.25, 1, 0.012, 0], pony: [0.024, 0.66, 0.55, 0.25, 1, 0.014, 0],
    'halflang-los': [0.024, 0.78, 0.55, 0.25, 1, 0.014, 0], afro: [0.055, 0.78, 0.55, 0.3, 1, 0.02, 0],
    'afro-fade': [0.045, 0.79, 0.68, 0.4, 1, 0.02, 1], 'afro-puff': [0.012, 0.79, 0.6, 0.3, 1, 0, 0],
    twists: [0.04, 0.78, 0.56, 0.3, 1, 0.012, 0], 'bantu-knots': [0.008, 0.79, 0.6, 0.3, 1, 0, 0],
    locs: [0.022, 0.78, 0.56, 0.28, 1, 0.01, 0], cornrows: [0.007, 0.79, 0.6, 0.3, 1, 0, 0],
    'box-braids': [0.016, 0.79, 0.58, 0.28, 1, 0.006, 0], 'lang-los': [0.022, 0.78, 0.55, 0.26, 1, 0.014, 0],
    'lang-middenscheiding': [0.02, 0.78, 0.55, 0.26, 1, 0.01, 0], paardenstaart: [0.012, 0.79, 0.6, 0.3, 1, 0.004, 0],
    'twee-vlechten': [0.012, 0.79, 0.6, 0.3, 1, 0.004, 0], knot: [0.012, 0.79, 0.6, 0.3, 1, 0.004, 0],
    manbun: [0.012, 0.79, 0.6, 0.3, 1, 0.004, 0], 'knot-laag': [0.012, 0.79, 0.6, 0.3, 1, 0.004, 0],
    'half-op': [0.022, 0.78, 0.55, 0.26, 1, 0.012, 0],
  }[ks];
  const haarD = modus === 'deel' ? DEEL.haar : DEEL.vast;
  const haarV = modus === 'deel' ? null : lineair(spec.haar.kleur.b);
  const huidV = lineair(spec.huid.b);
  const fadeV = modus === 'deel' ? null : lineair(spec.haar.kleur.b).map((c, i) => c * 0.55 + huidV[i] * 0.45);
  const r = (dikte, hl, top, vol, fade, { strepen = false, lumpy = krul, glans = true, hoedSchil = false, hoedV = null } = {}) => {
    const n = nH, rijen = fijn ? 5 : 3, rings = [];
    const hlF = (t) => {
      const voor = Math.max(0, -Math.sin(t)), achter = Math.max(0, Math.sin(t));
      return hl[1] + (hl[0] - hl[1]) * Math.pow(voor, 1.6) + (hl[2] - hl[1]) * Math.pow(achter, 1.1);
    };
    for (let j = 0; j < rijen; j++) {
      const u = j / (rijen - 1), ix = [];
      let cy = 0, cz = 0;
      for (let k = 0; k < n; k++) {
        const t = (k / n) * TAU, h0 = hlF(t), f = h0 + (Math.min(top, 0.985) - h0) * Math.pow(u, 0.85);
        const R = kopOp(f), voor = Math.max(0, -Math.sin(t));
        let d = dikte * (0.45 + 0.55 * u);
        if (fade && u < 0.5) d *= 0.35 + 1.3 * u;
        d += vol * voor * u * u;                                            // volume vooraan boven
        if (lumpy) d += ((k + j) % 2 ? 0.004 : -0.002) * (dikte > 0.02 ? 2 : 1);
        const X = Math.cos(t), Y = Math.sin(t);
        const x = X * (R.rx + d), z = R.cz + Y * (R.rz + d), y = R.y + d * (f - 0.45) * 1.2;
        cy += y; cz += z;
        let toon = 0.8 + 0.22 * u;
        if (glans && j === rijen - 2 && voor > 0.2) toon *= 1.22;           // glans
        if (strepen && k % 2) toon *= 0.72;
        if (!lumpy && k % 3 === 0) toon *= 0.93;                            // plukken
        let deel = hoedSchil ? DEEL.vast : haarD, vast = hoedSchil ? hoedV : haarV;
        if (!hoedSchil && fade && u < 0.3) { vast = fadeV; toon *= 0.95; if (modus === 'deel') toon *= 0.7; }
        ix.push(B.v(x, y, z, deel, toon, H, H, 1, vast));
      }
      rings.push({ ix, c: [0, cy / n, cz / n] });
    }
    for (let j = 0; j + 1 < rings.length; j++) verbind(B, rings[j], rings[j + 1]);
    // rand: een binnenring tegen de huid, zodat de haarlijn dikte heeft
    const bin = [], r0 = rings[0];
    for (let k = 0; k < n; k++) {
      const t = (k / n) * TAU, R = kopOp(hlF(t)), X = Math.cos(t), Y = Math.sin(t);
      bin.push(B.v(X * (R.rx - 0.003), R.y - 0.004, R.cz + Y * (R.rz - 0.003), hoedSchil ? DEEL.vast : haarD, 0.6, H, H, 1, hoedSchil ? hoedV : (fade ? fadeV : haarV)));
    }
    verbind(B, { ix: bin, c: [0, r0.c[1] - 0.03, r0.c[2]] }, { ix: r0.ix, c: [0, r0.c[1] - 0.03, r0.c[2]] });
    const laatste = rings[rings.length - 1];
    if (top >= 1) kap(B, laatste, [0, P.kruin + dikte * 1.05 + vol * 0.3, 0.006], hoedSchil ? DEEL.vast : haarD, 1.05, hBot, hoedSchil ? hoedV : haarV);
    return rings;
  };

  const kaal = !T;
  if (!kaal) {
    const [dikte, hv, hz, ha, top, vol, fade] = T;
    const onderHoed = !!hoed;
    r(onderHoed ? Math.min(dikte, 0.012) : dikte, [hv, hz, ha], onderHoed ? 1 : top, onderHoed ? 0 : vol, fade,
      { strepen: ['cornrows', 'box-braids', 'locs', 'twists'].includes(ks) });
    if (ks === 'hanenkam' && !onderHoed && fijn) {
      const kam = [0.62, 0.8, 0.95].map((f, i) => { const R = kopOp(f); return ring(B, [0, R.y + 0.03, R.cz - R.rz * (i === 0 ? 0.6 : i === 1 ? 0.1 : -0.5)], X3, Z3, 0.014, 0.03, 5, { bot: hBot, kl: () => [haarD, 1.05, haarV] }); });
      buis(B, kam, { onder: { p: [0, kopOp(0.6).y, -0.09 * hb], deel: haarD, toon: 0.9, bot: hBot, vast: haarV }, boven: { p: [0, kopOp(0.95).y - 0.01, 0.07 * hb], deel: haarD, toon: 0.9, bot: hBot, vast: haarV } });
    }
  } else if (modus === 'echt') {
    // kaal met stoppels: de schedel iets donkerder (geen schil)
  }
  // lang haar: twee gordijnen naast het gezicht en een paneel over de rug (gesloten vormen, geen binnenkant)
  const lang = { bob: [kin + 0.035, null], pony: [kin + 0.03, null], 'halflang-los': [P.nekbasis - 0.01, P.schouder - 0.02], 'half-op': [P.nekbasis - 0.01, P.schouder - 0.04],
    'lang-los': [P.schouder + 0.03, P.schouder - 0.18], 'lang-middenscheiding': [P.schouder + 0.03, P.schouder - 0.2], locs: [P.schouder + 0.02, P.schouder - 0.16],
    'box-braids': [P.schouder + 0.02, P.schouder - 0.24] }[ks];
  const strepen = ['box-braids', 'locs'].includes(ks);
  if (lang) {
    const [zij, rug] = lang;
    for (const f of [-1, 1]) {
      const a = kopOp(0.62), b = kopOp(0.3);
      const pts = [[f * (a.rx + 0.012), a.y, a.cz + 0.02, 0.018, 0.045], [f * (b.rx + 0.016), b.y, b.cz + 0.03, 0.02, 0.045], [f * (b.rx + 0.03), zij, b.cz + 0.05, 0.016, 0.04]];
      const rs = pts.map(([x, y, z, rx, rz]) => ring(B, [x, y, z], X3, Z3, rx, rz, fijn ? 6 : 4, { bot: hBot, kl: (t, cx) => [haarD, (strepen && cx > 0 ? 0.72 : 0.86) * (cx * f > 0 ? 1 : 0.85), haarV] }));
      buis(B, rs, { onder: { p: [pts[2][0], zij - 0.02, pts[2][2]], deel: haarD, toon: 0.7, bot: hBot, vast: haarV } });
    }
    if (rug) {
      const a = kopOp(0.5);
      const pts = [[a.y, 0.07, 0.04, a.cz + a.rz * 0.75], [P.nekbasis + 0.02, 0.085, 0.03, 0.1], [P.schouder, 0.1, 0.025, 0.12], [rug, 0.09, 0.02, 0.125]];
      const rs = pts.map(([y, rx, rz, cz], i) => ring(B, [0, y, cz], X3, Z3, rx, rz, fijn ? 8 : 6, { bot: i >= 2 ? [H, BOT.romp, 0.4] : hBot, kl: (t, cx) => [haarD, strepen && Math.round(cx * 4) % 2 ? 0.72 : 0.88, haarV] }));
      buis(B, rs, { onder: { p: [0, rug - 0.02, 0.125], deel: haarD, toon: 0.7, bot: [H, BOT.romp, 0.4], vast: haarV } });
    }
  }
  // staart, knot, vlechten
  const bol = (c, rad, n2) => {
    const rs = [-0.7, 0, 0.7].map(q => ring(B, [c[0], c[1] + q * rad, c[2]], X3, Z3, rad * Math.sqrt(1 - q * q * 0.9), rad * Math.sqrt(1 - q * q * 0.9), n2, { bot: hBot, kl: (t) => [haarD, 0.85 + 0.15 * Math.cos(t), haarV] }));
    buis(B, rs, { onder: { p: [c[0], c[1] - rad, c[2]], deel: haarD, toon: 0.7, bot: hBot, vast: haarV }, boven: { p: [c[0], c[1] + rad, c[2]], deel: haarD, toon: 1.1, bot: hBot, vast: haarV } });
  };
  if (!hoed || hoed.snit !== 'muts') {
    if (ks === 'knot' || ks === 'manbun' || ks === 'half-op') { const R = kopOp(0.86); bol([0, R.y + 0.01, R.cz + R.rz * 0.75], 0.042, fijn ? 6 : 4); }
    if (ks === 'knot-laag') { const R = kopOp(0.4); bol([0, R.y, R.cz + R.rz + 0.02], 0.04, fijn ? 6 : 4); }
    if (ks === 'afro-puff') { const R = kopOp(0.92); bol([0, R.y + 0.04, R.cz + 0.03], 0.07, fijn ? 8 : 6); }
    if (ks === 'bantu-knots' && fijn) for (const [x, f] of [[-0.05, 0.85], [0.05, 0.85], [0, 0.95], [-0.06, 0.65], [0.06, 0.65]]) { const R = kopOp(f); bol([x, R.y + 0.02, R.cz + 0.03], 0.022, 5); }
  }
  if (ks === 'paardenstaart' || ks === 'twee-vlechten') {
    const zijden = ks === 'paardenstaart' ? [0] : [-1, 1];
    for (const f of zijden) {
      const R = kopOp(ks === 'paardenstaart' ? 0.62 : 0.45);
      const x0 = f * R.rx * 0.7, z0 = R.cz + R.rz * (f ? 0.6 : 0.95);
      const pts = [[x0, R.y, z0 + 0.012, 0.03], [x0 * 1.2, P.nekbasis + 0.04, z0 + 0.05, 0.026], [x0 * 1.3, P.nekbasis - 0.1, z0 + 0.065, 0.018]];
      const rs = pts.map(([x, y, z, rr]) => ring(B, [x, y, z], X3, Z3, rr, rr, fijn ? 6 : 4, { bot: [H, H, 1], kl: (t) => [haarD, 0.82 + 0.15 * Math.cos(t), haarV] }));
      buis(B, rs, { onder: { p: [x0 * 1.3, P.nekbasis - 0.14, z0 + 0.065], deel: haarD, toon: 0.7, bot: hBot, vast: haarV } });
    }
  }
  // hoofddeksel
  if (hoed) {
    const hv = vastHoed || lineair('#2a2a2e');
    if (hoed.snit === 'muts') {
      r(0.026, [0.72, 0.6, 0.42], 1, 0, 0, { hoedSchil: true, hoedV: hv, lumpy: false, glans: false });
      const R = kopOp(0.66);
      const om = [0, 1].map(i => ring(B, [0, R.y + i * 0.03, R.cz + 0.004], X3, Z3, R.rx + 0.03, R.rz + 0.03, nH, { bot: hBot, kl: (t) => [DEEL.vast, 0.8 + 0.08 * Math.cos(t), hv] }));
      verbind(B, om[0], om[1]);
    } else {
      // pet of gleufhoed: een kapje en een klep
      const pet = hoed.snit === 'pet';
      r(0.02, pet ? [0.74, 0.62, 0.52] : [0.7, 0.66, 0.6], 1, pet ? 0 : 0.01, 0, { hoedSchil: true, hoedV: hv, lumpy: false, glans: false });
      const R = kopOp(pet ? 0.74 : 0.68), nk = fijn ? 9 : 5, bin = [], buit = [];
      const van = pet ? VOOR - 1.0 : 0, tot = pet ? VOOR + 1.0 : TAU, n2 = pet ? nk : nH;
      for (let k = 0; k <= (pet ? n2 : n2 - 1); k++) {
        const t = van + (tot - van) * k / n2, X = Math.cos(t), Y = Math.sin(t), rand = pet ? 0.075 * Math.pow(Math.max(0, -Y), 1.5) + 0.012 : 0.055;
        bin.push(B.v(X * (R.rx + 0.018), R.y, R.cz + Y * (R.rz + 0.018), DEEL.vast, 0.9, H, H, 1, hv));
        buit.push(B.v(X * (R.rx + 0.018 + rand), R.y - (pet ? 0.012 : 0.006), R.cz + Y * (R.rz + 0.018 + rand), DEEL.vast, 0.85, H, H, 1, hv));
      }
      const m = bin.length, cy = R.y;
      for (let k = 0; k < (pet ? m - 1 : m); k++) {
        const a = bin[k], b = bin[(k + 1) % m], c = buit[(k + 1) % m], d = buit[k];
        // beide kanten: boven (binnenpunt eronder) en onder (binnenpunt erboven)
        B.tri(a, b, c, 0, cy - 0.05, R.cz); B.tri(a, c, d, 0, cy - 0.05, R.cz);
        B.tri(a, c, b, 0, cy + 0.05, R.cz); B.tri(a, d, c, 0, cy + 0.05, R.cz);
      }
    }
  }
}
const X3 = [1, 0, 0], Z3 = [0, 0, 1];

// ---------------------------------------------------------------- normalen, kleuren, buffers
function afwerken(B, spec, kl, modus) {
  const nV = B.P.length / 3, nT = B.I.length / 3;
  const pos = new Float32Array(B.P), nrm = new Float32Array(nV * 3);
  for (let i = 0; i < B.I.length; i += 3) {
    const a = B.I[i], b = B.I[i + 1], c = B.I[i + 2];
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
    const vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const q of [a, b, c]) { nrm[q * 3] += nx; nrm[q * 3 + 1] += ny; nrm[q * 3 + 2] += nz; }
  }
  for (let i = 0; i < nV; i++) { const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1; nrm[i * 3] /= l; nrm[i * 3 + 1] /= l; nrm[i * 3 + 2] /= l; }
  const palet = paletVan(spec, kl);
  const kleur = new Float32Array(nV * 3), deel = new Uint8Array(nV), bot = new Uint8Array(nV * 2), gew = new Float32Array(nV);
  let kruin = 0;
  for (let i = 0; i < nV; i++) {
    const d = B.Dl[i], t = B.T[i], vv = B.V[i];
    deel[i] = d; bot[i * 2] = B.B[i * 2]; bot[i * 2 + 1] = B.B[i * 2 + 1]; gew[i] = B.W[i];
    let c;
    if (d === DEEL.vast) c = vv || [1, 0, 1];
    else if (modus === 'deel') c = [1, 1, 1];
    else c = palet[d];
    const tt = d === DEEL.vast || modus !== 'deel' ? t : t;
    kleur[i * 3] = c[0] * tt; kleur[i * 3 + 1] = c[1] * tt; kleur[i * 3 + 2] = c[2] * tt;
    if (d === DEEL.huid && B.B[i * 2] === BOT.hoofd) kruin = Math.max(kruin, pos[i * 3 + 1]);
  }
  const index = nV > 65535 ? new Uint32Array(B.I) : new Uint16Array(B.I);
  return { pos, nrm, kleur, deel, bot, gew, index, nV, nT, delen: B.delen, kruin, palet };
}

export function paletVan(spec, kl) {
  const p = [];
  p[DEEL.huid] = lineair(spec.huid.b);
  p[DEEL.haar] = lineair(spec.haar.kleur.b);
  p[DEEL.boven] = lineair(kl.boven.c);
  p[DEEL.jas] = lineair(kl.jas ? kl.jas.c : kl.boven.c);
  p[DEEL.broek] = lineair(kl.broek.c);
  p[DEEL.schoen] = lineair(kl.schoen.c);
  p[DEEL.vast] = [1, 1, 1];
  return p;
}
