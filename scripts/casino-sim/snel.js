'use strict';
// Snelle spellen en het rad narekenen met de motoren uit gedeeld/casino/ (pakket M4-01; was ontwerp/casino-sim/snel.js).
// - Mijnenveld: exact in centen met de breuken van de motor, de tabel uit ontwerp 07 §2.5, en hele rondes met de motor.
// - Hoogvlieger: exact met BigInt (P(c ≥ x) = 0,97 / x), vluchten met de motor, en de vensterregel met vertraging
//   (hier mag Math.exp en Math.log: dat is de servertijd, niet de motor).
// - Krasloten: exact, en de kaartmaker van de motor zonder fouten of bijna-prijzen.
// - Dagelijks rad: verwachte waarde in U, exact en met de motor.
// Gebruik: node snel.js [--snel|--groot] [--json]
const H = require('./hulp');
const { D, stat, stroom, fractie } = H;
const MV = H.motor('mijnenveld@1'), HV = H.motor('hoogvlieger@1'), KR = H.motor('kraslot@1'), RA = H.motor('rad@1');

// ontwerp 07 §2.5: bommen → [1e, 2e, 3e, stappen, laatste stap] (getoond, × 100)
const MIJN_ONTWERP = { 1: [101, 105, 110, 24, 2425], 3: [110, 125, 144, 22, 223100], 5: [121, 153, 195, 18, 245410], 10: [161, 277, 490, 11, 316752],
  15: [242, 646, 1859, 7, 388565], 20: [485, 2910, 22310, 4, 245410], 24: [2425, null, null, 1, 2425] };

function mijnenveld(N) {
  const M = D.mijnenveld, uit = { laagsteRtp: {}, tabel: {}, fout: [] }; const inzetten = [100, 1000, 10000];
  for (const e of inzetten) uit.laagsteRtp['€' + e / 100] = 1;
  let exactFout = 0;
  for (let m = M.bommen[0]; m <= M.bommen[1]; m++) {
    const lad = MV.ladder(M, m);
    for (const { k } of lad) {
      const b = MV._.breuk(M, m, k), C = MV._.C;
      // exact: x(k) · P(k) = 0,97, dus teller · C(25 − m, k) · 100 = 97 · noemer · C(25, k)
      if (b.teller * C(25 - m, k) * 100n !== 97n * b.noemer * C(25, k)) exactFout++;
      const kans = Number(C(25 - m, k) * 10n ** 15n / C(25, k)) / 1e15;
      for (const e of inzetten) { const rtp = MV.uitNa(M, e, m, k) / e * kans; if (rtp < uit.laagsteRtp['€' + e / 100]) uit.laagsteRtp['€' + e / 100] = rtp; }
    }
    if (MIJN_ONTWERP[m]) {
      const o = MIJN_ONTWERP[m], g = [lad[0], lad[1], lad[2]].map(x => x ? x.getoond : null);
      uit.tabel[m] = { eerste: g, stappen: lad.length, laatste: lad[lad.length - 1].getoond };
      if (g[0] !== o[0] || g[1] !== o[1] || g[2] !== o[2] || lad.length !== o[3] || lad[lad.length - 1].getoond !== o[4]) uit.fout.push('tabel bij ' + m + ' bommen wijkt af van het ontwerp');
    }
  }
  uit.exactFout = exactFout;
  // hele rondes met de motor: willekeurig aantal bommen en doel, € 10 inzet; verwacht = gemiddelde van de exacte stappen
  const r = stroom('mijn'), s = stat(); let verwacht = 0;
  for (let i = 0; i < N; i++) {
    const m = 1 + r.int(24), lad = MV.ladder(M, m), doel = 1 + r.int(lad.length);
    const C = MV._.C; verwacht += MV.uitNa(M, 1000, m, doel) * Number(C(25 - m, doel) * 10n ** 15n / C(25, doel)) / 1e15 / 1000;
    let t = MV.start(stroom('mijn:' + i), M, 1000, { bommen: m });
    const volg = r.schud(25, 25);
    for (let j = 0; t.status === 'open' && t.open.length < doel; j++) t = MV.actie(t, { soort: 'open', vak: volg[j] });
    if (t.status === 'open') t = MV.actie(t, { soort: 'uit' });
    s.add(t.uit / 1000);
  }
  uit.motor = { rondes: N, rtp: s.m, se: s.se, verwacht: verwacht / N };
  return uit;
}

// ---------- Hoogvlieger
function hoogvlieger(N, NV) {
  const Hd = D.hoogvlieger, uit = { exact: {} };
  let maxAfw = 0;
  for (const x of [101, 110, 150, 200, 300, 500, 1000, 2000, 5000, 10000, 50000, 100000]) {
    const p = Number(HV._.kansTeller(x, Hd.rtp)) / 2 ** 52, rtp = p * x / 100; uit.exact[x / 100] = { kans: p, rtp }; maxAfw = Math.max(maxAfw, Math.abs(rtp - 0.97));
  }
  uit.exactAfwijking = maxAfw; uit.directKnal = 1 - Number(HV._.kansTeller(101, Hd.rtp)) / 2 ** 52;
  // vluchten met de motor: automatisch uitstappen op 1,01 / 2 / 10 (zelfde knalpunt per vlucht)
  const doelen = [101, 200, 1000], w = {}; for (const x of doelen) w[x] = stat();
  for (let i = 0; i < N; i++) {
    for (const x of doelen) {
      const t = HV.afronden(HV.start(stroom('crash:' + i), Hd, 100, { doel: x }));
      w[x].add(t.uit / 100);
    }
  }
  uit.motor = { vluchten: N }; for (const x of doelen) uit.motor[x / 100] = { rtp: w[x].m, se: w[x].se };
  uit.venster = venster(NV);
  return uit;
}
// Vensterregel: speler stapt met de hand uit op 2,00× (reactie 150 ± 40 ms), vertraging d per kant. Server: x = min(x_gezien,
// m(t_a)); gewonnen als t_a ≤ t_knal + W en x ≤ c. Het knalbericht komt bij de speler op t_knal + W + d. Daarnaast een script
// dat het knalbericht afwacht en dan c − 0,01 claimt. De motor beslist; de tijd rekent dit script met e^(0,12·t).
function venster(N) {
  const Hd = D.hoogvlieger, g = Hd.groeiPer100 / 100, r = stroom('venster'), uit = {}; const doel = Math.log(2) / g;
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += fractie(r); return u - 3; };
  for (const d of [30, 100, 200, 400]) for (const soort of ['geen', 'venster']) {
    const W = soort === 'geen' ? 0 : HV.venster(2 * d, Hd) / 1000, ds = d / 1000; const tot = stat(); let script = 0;
    for (let i = 0; i < N; i++) {
      const t0 = HV.start(r, Hd, 100, { doel: 100000 }); const c = t0.c / 100, tk = Math.log(c) / g;
      const tTik = doel + 0.15 + 0.04 * gauss(), bericht = tk + W + ds;
      let winst = 0;
      if (tTik < bericht) {
        const xg = Math.floor(100 * Math.exp(g * tTik)), ta = tTik + ds; const x = Math.min(xg, Math.floor(100 * Math.exp(g * ta)));
        if (x >= 101) winst = HV.actie(t0, { soort: 'uit', x, opTijd: ta <= tk + W }).uit / 100;
      }
      tot.add(winst);
      const ta2 = bericht + ds;
      if (t0.c - 1 >= 101) script += HV.actie(t0, { soort: 'uit', x: t0.c - 1, opTijd: ta2 <= tk + W }).uit / 100;
    }
    uit[d + 'ms ' + soort] = { W, rtp: tot.m, se: tot.se, script: script / N };
  }
  return uit;
}

// ---------- Krasloten
function kraslot(N) {
  const K = D.kraslot, tab = K.prijzen, N0 = K.noemer;
  const rtp = tab.reduce((a, [m, w]) => a + m * w, 0) / N0, raak = tab.reduce((a, [, w]) => a + w, 0) / N0, meer = tab.filter(([m]) => m > 1).reduce((a, [, w]) => a + w, 0) / N0;
  const hoog = new Set(K.hoog); let fout = 0, hoogTwee = 0; const s = stat();
  for (let i = 0; i < N; i++) {
    const t = KR.start(stroom('kras:' + i), K, 100, {}); s.add(t.uit / 100);
    const c = {}; t.vak.forEach(v => { c[v] = (c[v] || 0) + 1; });
    const drie = Object.keys(c).filter(v => c[v] >= 3).map(Number);
    if (t.prijs ? (drie.length !== 1 || drie[0] !== t.prijs) : drie.length !== 0) fout++;
    if (t.vak.length !== 9 || t.vak.some(v => v == null)) fout++;
    for (const h of hoog) if (h !== t.prijs && (c[h] || 0) >= 2) hoogTwee++;
  }
  return { rtp, raak, meerDanInzet: meer, kaarten: N, motor: { rtp: s.m, se: s.se }, fouteKaarten: fout, hoogBedragTweeKeer: hoogTwee };
}

// ---------- Dagelijks rad (waarde in U)
function rad(N, krasRtp) {
  const R = D.rad, nv = R.vakken.length, nb = R.bonus.length;
  const bonusEV = R.bonus.reduce((a, v) => a + v, 0) / nb / 1000;
  let ev = 0; for (const v of R.vakken) ev += (v === 'kras' ? R.kraslot / 1000 * krasRtp : v === 'goud' ? bonusEV : v / 1000) / nv;
  const U = 101400, s = stat();
  for (let i = 0; i < N; i++) { const t = RA.start(stroom('rad:' + i), R, 0, { U }); s.add((t.uit + t.kraslot * krasRtp) / U); }
  const hoogste = Math.max(...R.bonus) / 1000;
  return { vakken: nv, verwachtU: ev, bonusEV, hoogste, kansHoogste: 1 / nv * R.bonus.filter(v => v / 1000 === hoogste).length / nb,
    alsDeelVanDaginkomen: ev * 60 / 1000, motor: { draaien: N, U: s.m, se: s.se } };
}

function alles(F) {
  const t0 = Date.now();
  const kr = kraslot(Math.round(3e5 * F));
  const uit = { mijnenveld: mijnenveld(Math.round(1e5 * F)), hoogvlieger: hoogvlieger(Math.round(1e5 * F), Math.round(1e5 * F)), kraslot: kr, rad: rad(Math.round(1e5 * F), kr.rtp) };
  uit.sec = (Date.now() - t0) / 1000;
  return uit;
}

if (require.main === module) {
  const S = H.schaal(process.argv);
  const u = alles(S.F);
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(u));
  else console.log(JSON.stringify(u, (k, v) => typeof v === 'number' ? +v.toPrecision(6) : v, 1));
}
module.exports = { mijnenveld, hoogvlieger, venster, kraslot, rad, alles };
