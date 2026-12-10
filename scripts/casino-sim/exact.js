'use strict';
// Exacte RTP van Visdief en Gouden Draak, rechtstreeks uit de tabellen in gedeeld/casino/casino-data.js (pakket M4-01;
// was docs/revamp/ontwerp/casino-sim/slots-exact.js). Dit is het rekenmodel; slots.js legt de motoren ernaast.
// Methode (advies 07-casino/01 §3.2): lijnwinst door alle combinaties per lijn op te tellen, bonuskans binomiaal, de
// Visdief-bonus als Markov-keten op (ronde, spins over, gevangen), de gratis spins van Draak met Wald, de muntenbonus als
// keten op (munten, spins over). Alles in honderdsten van de inzet (h), daarna / 100. Zonder de max-win-grens; die wordt in
// slots.js apart gesimuleerd met de motor. Kommagetallen mogen hier: dit is rekenwerk, geen motor.
const som = a => a.reduce((x, y) => x + y, 0);
const binom = (n, p) => { const o = []; let c = 1; for (let k = 0; k <= n; k++) { o.push(c * p ** k * (1 - p) ** (n - k)); c = c * (n - k) / (k + 1); } return o; };
const startSpins = (V, sc) => { let n = 0; for (const [vanaf, s] of V.bonus.start) if (sc >= vanaf) n = s; return n; };

// cats: per rol een lijst {p, s} (symbool), {p, w:1} (wild) of {p, stop:1}; betaal(sym, n) in h
function lijnEV(cats, betaal, wildSym) {
  let ev = 0;
  const uit = (sym, n) => n >= 3 ? (sym == null ? (wildSym == null ? 0 : betaal(wildSym, n)) : betaal(sym, n)) : 0;
  const rec = (c, sym, n, pr) => {
    if (pr === 0) return;
    if (c === 5) { ev += pr * uit(sym, n); return; }
    for (const x of cats[c]) {
      const q = pr * x.p;
      if (x.stop) { ev += q * uit(sym, n); continue; }
      if (x.w) { rec(c + 1, sym, n + 1, q); continue; }
      if (sym == null) { rec(c + 1, x.s, n + 1, q); continue; }
      if (x.s === sym) { rec(c + 1, sym, n + 1, q); continue; }
      ev += q * uit(sym, n);
    }
  };
  rec(0, null, 0, 1);
  return ev;
}

function visdief(V) {
  const S = V.symbolen, VIS = S.findIndex(s => s.id === 'vis'), nl = V.lijnen.length, p = V.boei / 1000;
  const W = som(S.map(s => s.w));
  const basis = [...Array(5)].map(() => [...S.map((s, i) => ({ p: (1 - p / V.rijen) * s.w / W, s: i })), { p: p / V.rijen, stop: 1 }]);
  const baseEV = nl * lijnEV(basis, (s, n) => S[s].h[n - 3], null) / 100;
  const fsTot = W - S[VIS].w + V.bonus.visW; const lineFS = {}, aW = {}, bW = {};
  for (let wl = 0; wl < 4; wl++) {
    const ww = V.bonus.wild[wl], T = fsTot + ww; aW[wl] = ww / T; bW[wl] = V.bonus.visW / T;
    const cats = [...Array(5)].map(() => [...S.map((s, i) => ({ p: (i === VIS ? V.bonus.visW : s.w) / T, s: i })), { p: ww / T, w: 1 }]);
    lineFS[wl] = nl * lijnEV(cats, (s, n) => S[s].hb[n - 3], V.wildBetaaltAls) / 100;
  }
  const Ev = rd => { let s = 0, t = 0; for (const [h, w, groot] of V.bonus.vissen) { const ww = groot ? groot[rd] : w; s += h * ww; t += ww; } return s / t / 100; };
  const cel = 5 * V.rijen, memo = new Map();
  function Vf(lvl, left, caught) {
    const key = lvl * 1e4 + left * 100 + caught; if (memo.has(key)) return memo.get(key); let v;
    if (left === 0) v = (lvl < 3 && caught >= (lvl + 1) * V.bonus.perRonde) ? Vf(lvl + 1, V.bonus.nieuweRonde, caught) : 0;
    else {
      const wl = Math.min(3, Math.floor(caught / V.bonus.perRonde)), m = V.bonus.rondeX[lvl], a = aW[wl], b = bW[wl];
      v = m * (lineFS[wl] + cel * (cel - 1) * a * b * Ev(lvl)); const bn = binom(cel, a);
      for (let x = 0; x <= cel; x++) if (bn[x] > 1e-18) v += bn[x] * Vf(lvl, left - 1, Math.min(16, caught + x));
    }
    memo.set(key, v); return v;
  }
  const memo2 = new Map();
  function R(lvl, left, caught, doel) {
    const key = doel * 1e6 + lvl * 1e4 + left * 100 + caught; if (memo2.has(key)) return memo2.get(key); let v;
    if (lvl >= doel) v = 1; else if (left === 0) v = (lvl < 3 && caught >= (lvl + 1) * V.bonus.perRonde) ? R(lvl + 1, V.bonus.nieuweRonde, caught, doel) : 0;
    else { const wl = Math.min(3, Math.floor(caught / V.bonus.perRonde)), bn = binom(cel, aW[wl]); v = 0; for (let x = 0; x <= cel; x++) if (bn[x] > 1e-18) v += bn[x] * R(lvl, left - 1, Math.min(16, caught + x), doel); }
    memo2.set(key, v); return v;
  }
  const B = { 3: Vf(0, startSpins(V, 3), 0), 4: Vf(0, startSpins(V, 4), 0), 5: Vf(0, startSpins(V, 5), 0) };
  const sc = binom(5, p), pt = sc[3] + sc[4] + sc[5], bonusDeel = sc[3] * B[3] + sc[4] * B[4] + sc[5] * B[5];
  const kb = binom(2, V.koop.p / 1000), koopW = kb[0] * B[3] + kb[1] * B[4] + kb[2] * B[5];
  const s3 = startSpins(V, 3);
  return {
    basis: baseEV, bonusDeel, rtp: baseEV + bonusDeel, bonusEen_op: 1 / pt, bonusGem: bonusDeel / pt, B, koop: koopW / V.koop.prijs, koopGem: koopW,
    kansBoei: { 3: sc[3] / pt, 4: sc[4] / pt, 5: sc[5] / pt },
    ronde2: R(0, s3, 0, 1), ronde3: R(0, s3, 0, 2), ronde4: R(0, s3, 0, 3)
  };
}

function draak(D) {
  const S = D.symbolen, nl = D.lijnen.length, R = D.rijen, p = D.gong.p / 1000, q = D.munt.q / 1000;
  const SW = som(S.map(s => s.w));
  const rol = c => {
    const sc = [0, 2, 4].includes(c) ? p / R : 0, rest = 1 - sc, wild = c >= 1 && c <= 3, T = SW + (wild ? D.parel.w : 0);
    const o = S.map((s, i) => ({ p: rest * (1 - q) * s.w / T, s: i })); if (wild) o.push({ p: rest * (1 - q) * D.parel.w / T, w: 1 }); o.push({ p: rest * q + sc, stop: 1 }); return o;
  };
  const baseEV = nl * lijnEV([0, 1, 2, 3, 4].map(rol), (s, n) => S[s].h[n - 3], null) / 100;
  const CW = som(S.map(s => s.cw)) + D.parel.cw + D.gong.cw, e = D.gratis.gongBuiten / 1000 / R;
  const buiten = [...S.map((s, i) => ({ p: (1 - e) * s.w / SW, s: i })), { p: e, stop: 1 }]; let spinEV = 0;
  for (let i = 0; i < S.length + 2; i++) {
    const pb = i < S.length ? S[i].cw / CW : i === S.length ? D.parel.cw / CW : D.gong.cw / CW;
    const mid = i < S.length ? [{ p: 1, s: i }] : i === S.length ? [{ p: 1, w: 1 }] : [{ p: 1, stop: 1 }];
    spinEV += pb * nl * lijnEV([buiten, mid, mid, mid, buiten], (s, n) => S[s].hb[n - 3], null) / 100;
  }
  const g = D.gratis.gongBuiten / 1000, re = D.gong.cw / CW * g * g, EN = D.gratis.start / (1 - D.gratis.erbij * re), fsEV = EN * spinEV;
  const MT = som(D.munten.map(m => m[1])), Em = D.munten.reduce((a, m) => a + m[0] * m[1], 0) / MT / 100, N = 5 * R, pk = D.munt.pk.map(x => x / 1000);
  const spinT = n0 => {
    let d = new Array(N + 1).fill(0); d[n0] = 1; for (let j = 0; j < N - n0; j++) {
      const nd = new Array(N + 1).fill(0);
      for (let n = 0; n <= N; n++) { if (!d[n]) continue; const pp = n < N ? pk[n] : 0; nd[n] += d[n] * (1 - pp); if (n < N) nd[n + 1] += d[n] * pp; } d = nd;
    } return d;
  };
  const TT = [...Array(N + 1)].map((_, n) => n < N ? spinT(n) : null);
  const H = n0 => {
    let st = new Map([[n0 * 10 + D.munt.spins, 1]]); const fin = new Array(N + 1).fill(0);
    while (st.size) {
      const ns = new Map(); for (const [key, pr] of st) {
        const n = Math.floor(key / 10), left = key % 10; if (n === N || left === 0) { fin[n] += pr; continue; }
        const t = TT[n]; for (let m = n; m <= N; m++) { if (!t[m]) continue; const nl2 = m > n ? D.munt.spins : left - 1, kk = m * 10 + nl2; ns.set(kk, (ns.get(kk) || 0) + pr * t[m]); }
      } st = ns;
    }
    let ev = 0; for (let k = 0; k <= N; k++) ev += fin[k] * (k === N ? D.mega : k * Em); return { ev, vol: fin[N] };
  };
  const conv = (a, b) => { const o = new Array(a.length + b.length - 1).fill(0); a.forEach((x, i) => b.forEach((y, j) => { o[i + j] += x * y; })); return o; };
  let cnt = [1]; for (let c = 0; c < 5; c++) {
    const sc = [0, 2, 4].includes(c);
    const r = sc ? binom(R - 1, q).map(x => x * p).concat([0]).map((x, i) => x + (1 - p) * binom(R, q)[i]) : binom(R, q); cnt = conv(cnt, r);
  }
  let hsDeel = 0, pHs = 0, vol = 0; for (let n = D.munt.trigger; n <= N; n++) { const h = H(n); hsDeel += cnt[n] * h.ev; pHs += cnt[n]; vol += cnt[n] * h.vol; }
  let koopH = 0, koopVol = 0; for (let n = 0; n <= N; n++) { const h = H(Math.max(D.munt.trigger, n)); koopH += cnt[n] * h.ev; koopVol += cnt[n] * h.vol; }
  const pf = p ** 3;
  return {
    basis: baseEV, fsDeel: pf * fsEV, muntDeel: hsDeel, rtp: baseEV + pf * fsEV + hsDeel, fsEen_op: 1 / pf, fsGem: fsEV, fsSpinsGem: EN,
    muntEen_op: 1 / pHs, muntGem: hsDeel / pHs, bordVolPerMuntenbonus: vol / pHs, megaEen_opSpins: 1 / vol,
    koopFs: fsEV / D.koop.fs, koopMunten: koopH / D.koop.munten, koopMuntenGem: koopH, bordVolBijKoop: koopVol
  };
}

module.exports = { visdief, draak, lijnEV, binom, startSpins };
