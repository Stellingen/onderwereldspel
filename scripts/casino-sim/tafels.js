'use strict';
// Tafelspellen narekenen met de motoren uit gedeeld/casino/ (pakket M4-01; was ontwerp/casino-sim/tafels.js).
// - Blackjack: simulatie met de motor zelf (start, actie, Spiekbriefje); Perfect Pairs en 21+3 exact met de
//   bijzetfuncties van de motor.
// - Baccarat: exact door alle kaartwaarden op te sommen en elke hand door de trekregels van de motor te halen; plus
//   een simulatie met de motor.
// - Videopoker 9/6: exact, beste keuze over alle 2.598.960 delingen, met de uitbetaling van de motor; plus een steekproef
//   waarin besteVast() van de motor hetzelfde kiest.
// - Roulette: exact over alle 37 uitkomsten voor alle 157 posities en de vier wielgroepen, met de motor.
// - Hold'em: handwaardering over alle 2.598.960 handen; altijd meespelen, de vuistregel en de beste keuze (geneste
//   steekproef) met de afrekening van de motor; plus hele rondes met de motor.
// Gebruik: node tafels.js [--snel|--groot] [--json]
const H = require('./hulp');
const { D, stat, stroom, POKER } = H;
const BJ = H.motor('blackjack@1'), BA = H.motor('baccarat@1'), VP = H.motor('videopoker@1'), RO = H.motor('roulette@1'), HE = H.motor('holdem@1');

// ---------- Blackjack met de motor: hoofdinzet € 1, Spiekbriefje bij elke keuze
function blackjack(n) {
  const s = stat(); const inzet = 100;
  for (let i = 0; i < n; i++) {
    const rf = () => stroom('bj:' + i);
    let t = BJ.start(rf(), D.blackjack, inzet, {});
    while (t.status === 'open') t = BJ.actie(t, { soort: BJ.advies(BJ.zicht(t)) }, rf());
    s.add((t.uit - t.inzet) / inzet);
  }
  return { rtp: 1 + s.m, se: s.se, n };
}

// ---------- Perfect Pairs en 21+3, exact voor 6 kaartspellen, met de bijzetfuncties van de motor
function bijzetten() {
  const Dk = D.blackjack.spellen, B = D.blackjack;
  let pp = 0, ppN = 0;
  for (let a = 0; a < 52; a++) for (let b = 0; b < 52; b++) {
    const w = Dk * (b === a ? Dk - 1 : Dk); pp += w * BJ._.perfectPairs(B, a, b, 1); ppN += w;
  }
  let ev = 0, n = 0;
  for (let a = 0; a < 52; a++) for (let b = 0; b < 52; b++) for (let c = 0; c < 52; c++) {
    const w = Dk * (b === a ? Dk - 1 : Dk) * (c === a && c === b ? Dk - 2 : (c === a || c === b) ? Dk - 1 : Dk); if (w <= 0) continue;
    ev += w * BJ._.eenentwintigPlus3(B, a, b, c, 1); n += w;
  }
  return { perfectPairs: pp / ppN, eenentwintigPlus3: ev / n };
}

// ---------- Baccarat exact: alle reeksen kaartwaarden, door de trekregels van de motor
function baccarat() {
  const dek = D.baccarat.spellen, tel = [16 * dek, 4 * dek, 4 * dek, 4 * dek, 4 * dek, 4 * dek, 4 * dek, 4 * dek, 4 * dek, 4 * dek];
  const totaal = 52 * dek, id = v => v === 0 ? 8 : v === 1 ? 12 : v - 2;  // een kaart met die punten
  let pS = 0, pB = 0, pG = 0;
  // de motor trekt hooguit 6 kaarten; we sommen alle reeksen van 6 waarden op (extra kaarten hebben geen invloed)
  const c = tel.slice(), reeks = [];
  (function rec(diepte, pr) {
    if (diepte === 6) {
      let k = 0; const h = BA._.hand({ trek: () => id(reeks[k++]) });
      if (h.s > h.b) pS += pr; else if (h.b > h.s) pB += pr; else pG += pr; return;
    }
    for (let v = 0; v < 10; v++) { if (!c[v]) continue; const q = c[v] / (totaal - diepte); c[v]--; reeks.push(v); rec(diepte + 1, pr * q); reeks.pop(); c[v]++; }
  })(0, 1);
  const B = D.baccarat;
  return { speler: pS * 2 + pG, bank: pB * (1 + B.bankPer100 / 100) + pG, gelijk: pG * (B.gelijkspel + 1), kansen: { speler: pS, bank: pB, gelijk: pG } };
}
function baccaratMotor(n) {
  const s = { speler: stat(), bank: stat(), gelijk: stat() };
  for (let i = 0; i < n; i++) {
    for (const kant of ['speler', 'bank', 'gelijk']) {
      const t = BA.start(stroom('bac:' + i), D.baccarat, 100, { [kant]: 100 });
      s[kant].add(t.uit / 100);
    }
  }
  return { speler: { m: s.speler.m, se: s.speler.se }, bank: { m: s.bank.m, se: s.bank.se }, gelijk: { m: s.gelijk.m, se: s.gelijk.se }, n };
}

// ---------- Videopoker 9/6 exact (beste keuze), uitbetaling uit de motor
function videopoker(steekproef) {
  const t0 = Date.now(); const C = [];
  for (let n = 0; n <= 52; n++) { C.push([]); for (let k = 0; k <= 5; k++) C[n].push(k === 0 ? 1 : n < k ? 0 : (C[n - 1] ? C[n - 1][k - 1] + C[n - 1][k] : 0)); }
  const tab = D.videopoker.tabel;
  const T = [0, 1, 2, 3, 4, 5].map(k => new Float64Array(C[52][k]));
  const idx = sub => { let i = 0; for (let j = 0; j < sub.length; j++) i += C[sub[j]][j + 1]; return i; };
  const h = [0, 0, 0, 0, 0];
  for (h[0] = 0; h[0] < 52; h[0]++) for (h[1] = h[0] + 1; h[1] < 52; h[1]++) for (h[2] = h[1] + 1; h[2] < 52; h[2]++) for (h[3] = h[2] + 1; h[3] < 52; h[3]++) for (h[4] = h[3] + 1; h[4] < 52; h[4]++) {
    const p = VP._.hand(h, tab).x; if (!p) continue;
    for (let m = 0; m < 32; m++) { const sub = []; for (let j = 0; j < 5; j++) if (m >> j & 1) sub.push(h[j]); T[sub.length][idx(sub)] += p; }
  }
  const noem = [0, 1, 2, 3, 4, 5].map(k => C[47][5 - k]); let som = 0, n = 0; const f = new Float64Array(32); const pc = [];
  for (let m = 0; m < 32; m++) { let c = 0; for (let j = 0; j < 5; j++) c += m >> j & 1; pc.push(c); }
  const houdTel = new Array(6).fill(0); const best = new Map(); const wil = new Set(steekproef.map(x => x.join(',')));
  for (h[0] = 0; h[0] < 52; h[0]++) for (h[1] = h[0] + 1; h[1] < 52; h[1]++) for (h[2] = h[1] + 1; h[2] < 52; h[2]++) for (h[3] = h[2] + 1; h[3] < 52; h[3]++) for (h[4] = h[3] + 1; h[4] < 52; h[4]++) {
    for (let m = 0; m < 32; m++) { let i = 0, j2 = 0; for (let j = 0; j < 5; j++) if (m >> j & 1) { j2++; i += C[h[j]][j2]; } f[m] = T[pc[m]][i]; }
    for (let b = 0; b < 5; b++) for (let m = 0; m < 32; m++) if (!(m >> b & 1)) f[m] -= f[m | 1 << b];
    let be = -1, bm = 0; for (let m = 0; m < 32; m++) { const ev = f[m] / noem[pc[m]]; if (ev > be + 1e-12) { be = ev; bm = m; } }
    som += be; n++; houdTel[pc[bm]]++;
    if (wil.has(h.join(','))) best.set(h.join(','), { ev: be, mask: bm });
  }
  // motor: besteVast() kiest voor de steekproef dezelfde waarde als het rekenmodel
  let anders = 0;
  for (const hand of steekproef) {
    const ref = best.get(hand.join(',')); const m = VP.besteVast(hand, D.videopoker);
    // waarde van de keuze van de motor opnieuw uit de tabel (inclusie-exclusie over de supersets van het masker)
    let fm = 0;
    (function ev() {
      let s = 0; for (let mm = 0; mm < 32; mm++) {
        let isSuper = true; for (let j = 0; j < 5; j++) if ((m >> j & 1) && !(mm >> j & 1)) isSuper = false; if (!isSuper) continue;
        const sb = []; for (let j = 0; j < 5; j++) if (mm >> j & 1) sb.push(hand[j]);
        let ii = 0; for (let j = 0; j < sb.length; j++) ii += C[sb[j]][j + 1];
        s += ((pc[mm] - pc[m]) % 2 ? -1 : 1) * T[pc[mm]][ii];
      } fm = s / noem[pc[m]];
    })();
    if (Math.abs(fm - ref.ev) > 1e-9) anders++;
  }
  return { rtp: som / n, delingen: n, sec: (Date.now() - t0) / 1000, houdt: houdTel.map(x => x / n), steekproef: steekproef.length, motorAnders: anders };
}

// ---------- Roulette exact met de motor: elke positie over alle 37 uitkomsten
function roulette() {
  const R = D.roulette, pos = RO.posities(R), uit = { posities: 0, perSoort: {}, fout: [] };
  const rtpVan = f => { let s = 0; for (let g = 0; g <= 36; g++) s += RO._.terug(f, g, R.laPartage); return s / 37 / f.bedrag; };
  for (const sl in pos) {
    uit.posities++;
    const rtp = rtpVan({ getallen: pos[sl].getallen, kans: pos[sl].kans, bedrag: 100 });
    const soort = pos[sl].kans ? 'kans' : sl.split(':')[0];
    (uit.perSoort[soort] = uit.perSoort[soort] || []).push(rtp);
  }
  for (const g in R.groepen) {
    const f = RO.fiches(R, { inzetten: [['groep:' + g, 100]] }); let s = 0, inz = 0;
    for (const x of f) { s += rtpVan(x) * x.bedrag; inz += x.bedrag; }
    (uit.perSoort.groep = uit.perSoort.groep || []).push(s / inz);
  }
  const alle = [].concat(...Object.entries(uit.perSoort).filter(([k]) => k !== 'kans').map(([, v]) => v));
  uit.binnen = { min: Math.min(...alle), max: Math.max(...alle) };
  uit.kansen = { min: Math.min(...uit.perSoort.kans), max: Math.max(...uit.perSoort.kans) };
  delete uit.perSoort;
  return uit;
}
function rouletteMotor(n) {
  const s = stat(), k = stat();
  for (let i = 0; i < n; i++) {
    const t = RO.start(stroom('rl:' + i), D.roulette, undefined, { inzetten: [['nummer:17', 100], ['rood', 100]] });
    s.add(t.terug[0] / 100); k.add(t.terug[1] / 100);
  }
  return { nummer: { m: s.m, se: s.se }, rood: { m: k.m, se: k.se }, n };
}

// ---------- Hold'em
function telHanden() {
  const tel = new Array(10).fill(0), h = [0, 0, 0, 0, 0];
  for (h[0] = 0; h[0] < 52; h[0]++) for (h[1] = h[0] + 1; h[1] < 52; h[1]++) for (h[2] = h[1] + 1; h[2] < 52; h[2]++) for (h[3] = h[2] + 1; h[3] < 52; h[3]++) for (h[4] = h[3] + 1; h[4] < 52; h[4]++) tel[POKER.waardeer(h) >> 20]++;
  return tel;
}
// alle 133.784.560 handen van 7 kaarten (alleen in de lanceringsrun, ±1 minuut)
function telHanden7() {
  const tel = new Array(10).fill(0), h = [0, 0, 0, 0, 0, 0, 0];
  for (h[0] = 0; h[0] < 52; h[0]++) for (h[1] = h[0] + 1; h[1] < 52; h[1]++) for (h[2] = h[1] + 1; h[2] < 52; h[2]++)
    for (h[3] = h[2] + 1; h[3] < 52; h[3]++) for (h[4] = h[3] + 1; h[4] < 52; h[4]++) for (h[5] = h[4] + 1; h[5] < 52; h[5]++)
      for (h[6] = h[5] + 1; h[6] < 52; h[6]++) tel[POKER.waardeer(h) >> 20]++;
  return tel;
}
function holdem(NA, NS, M, NM) {
  const P = D.holdem, r = stroom('holdem');
  const deck = new Int8Array(52); for (let i = 0; i < 52; i++) deck[i] = i;
  const schud = (van, tot) => { for (let i = van; i < tot; i++) { const j = i + r.int(52 - i); const t = deck[i]; deck[i] = deck[j]; deck[j] = t; } };
  const netto = (sp, de, ta) => HE._.meespelen(P, sp, de, ta).terug - 1 - P.meespelen;   // in antes, bij meespelen
  // 1. altijd meespelen
  const A = stat(); let nq = 0;
  for (let n = 0; n < NA; n++) {
    schud(0, 9); const sp = [deck[0], deck[1]], de = [deck[2], deck[3]], ta = [deck[4], deck[5], deck[6], deck[7], deck[8]];
    const u = HE._.meespelen(P, sp, de, ta); A.add(u.terug - 3); if (!u.dealerSpeelt) nq++;
  }
  // 2. geneste steekproef per situatie (2 + flop): waarde van meespelen; beslissen en meten op aparte helften
  let winOpt = 0, winOpt2 = 0, pasOpt = 0, winV = 0, pasV = 0, somEv = 0; const half = M / 2;
  for (let n = 0; n < NS; n++) {
    schud(0, 5); const sp = [deck[0], deck[1]], flop = [deck[2], deck[3], deck[4]]; let a = 0, b = 0;
    for (let j = 0; j < M; j++) { schud(5, 9); const x = netto(sp, [deck[5], deck[6]], [flop[0], flop[1], flop[2], deck[7], deck[8]]); if (j < half) a += x; else b += x; }
    const evA = a / half, evB = b / half, ev = (a + b) / M; somEv += ev;
    if (evA < -1) { winOpt += -1 - evB; pasOpt++; } if (ev < -1) winOpt2 += -1 - ev;
    if (!HE.vuistregel(sp, flop)) { winV += -1 - ev; pasV++; }
  }
  const heA = -A.m;
  // 3. hele rondes met de motor, keuze volgens de vuistregel
  const V = stat();
  for (let i = 0; i < NM; i++) {
    let t = HE.start(stroom('he:' + i), P, 100); const z = HE.zicht(t);
    t = HE.actie(t, { soort: HE.vuistregel(z.speler, z.flop) ? 'mee' : 'pas' });
    V.add((t.uit - t.inzet) / 100);
  }
  return {
    altijdMeespelen: { handen: NA, huisvoordeel: heA, se: A.se, dealerSpeeltNiet: nq / NA },
    besteKeuze: { situaties: NS, inner: M, altijdInDezeSteekproef: -somEv / NS, huisvoordeelBoven: heA - winOpt / NS, huisvoordeelOnder: heA - winOpt2 / NS, passen: pasOpt / NS },
    vuistregel: { huisvoordeel: heA - winV / NS, verschilMetAltijd: winV / NS, passen: pasV / NS },
    motorVuistregel: { rondes: NM, huisvoordeel: -V.m, se: V.se }
  };
}

function alles(F) {
  const t0 = Date.now(), uit = {};
  let t = Date.now(); uit.blackjack = blackjack(Math.round(1e6 * F)); uit.blackjack.sec = (Date.now() - t) / 1000;
  uit.bijzetten = bijzetten();
  uit.baccarat = baccarat(); uit.baccaratMotor = baccaratMotor(Math.round(1e5 * F));
  uit.roulette = roulette(); uit.rouletteMotor = rouletteMotor(Math.round(2e5 * F));
  const r = stroom('vp-steekproef'); const steek = [];
  for (let i = 0; i < 12; i++) { const h = r.schud(52, 5).slice(0, 5); const s = []; for (let w = 0; w < 52; w++) if (h.includes(w)) s.push(w); steek.push(s); }
  t = Date.now(); uit.videopoker = videopoker(steek); uit.videopoker.sec = (Date.now() - t) / 1000;
  t = Date.now(); uit.handen = telHanden(); uit.handenSec = (Date.now() - t) / 1000;
  if (F >= 10) { t = Date.now(); uit.handen7 = telHanden7(); uit.handen7Sec = (Date.now() - t) / 1000; }
  t = Date.now(); uit.holdem = holdem(Math.round(1e6 * F), Math.round(8000 * F), 500, Math.round(1e5 * F)); uit.holdem.sec = (Date.now() - t) / 1000;
  uit.sec = (Date.now() - t0) / 1000;
  return uit;
}

if (require.main === module) {
  const S = H.schaal(process.argv);
  const u = alles(S.F);
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(u));
  else console.log(JSON.stringify(u, (k, v) => typeof v === 'number' ? +v.toPrecision(6) : v, 1));
}
module.exports = { blackjack, bijzetten, baccarat, baccaratMotor, videopoker, roulette, rouletteMotor, holdem, telHanden, telHanden7, alles };
