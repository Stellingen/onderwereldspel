'use strict';
// Slots narekenen met de motoren uit gedeeld/casino/ en de tabellen uit casino-data.js (pakket M4-01).
// - Visdief en Gouden Draak: RTP exact (exact.js); hier de controle van motor tegen rekenmodel en de afkap door de max win.
// - Suikerbaron: tumbles zijn niet op te tellen. Gelaagde simulatie (advies 07-casino/01 §3.2): exacte kans op het aantal
//   lolly's in de eerste val, per laag apart gesimuleerd met de tumble-code van de motor; in de bonus de kauwgomballen
//   vervangen door hun verwachting (Rao-Blackwell) en het aantal spins met Wald; de afkap door de max win apart.
// - Gevoel per slot met hele rondes van de motor: σ, raak, meer dan de inzet terug, bonus 1 op, mediaan en staart.
// Gebruik: node slots.js [--snel|--groot] [--json]   (--json: alleen de uitkomst als JSON op stdout, voor alles.js)
const H = require('./hulp');
const E = require('./exact');
const { D, stat, binom, stroom, fractie } = H;
const SB = H.motor('suikerbaron@1')._, VD = H.motor('visdief@1')._, DR = H.motor('draak@1')._;

// T0 (optioneel): een andere tabel, voor de ante (lolly weegt dan ante.lolly in het basisspel, precies wat de motor doet)
function suikerbaron(zaad, F, T0) {
  const T = T0 || D.suikerbaron, P = SB.voorbereid(T), r = stroom('zoet-laag' + zaad), cap = T.maxWin * 100;
  const ps = T.lolly.w / P.tB, P0 = binom(P.N, ps);
  const NS = [1.2e6, 1e6, 3.2e5, 1.6e5, 4e4, 2e4, 8e3, 4e3].map(x => Math.max(200, Math.round(x * F)));
  let Tm = 0, Sm = 0, PT = 0, Tv = 0, PTv = 0, Sv = 0;
  for (let s = 0; s < NS.length; s++) {
    const t = stat(), sp = stat(), tr = stat();
    for (let i = 0; i < NS[s]; i++) {
      const pos = r.schud(P.N, s), g = new Array(P.N);
      for (let j = 0; j < P.N; j++) g[j] = -1;
      for (let j = 0; j < s; j++) g[pos[j]] = SB.LOL;
      for (let j = 0; j < P.N; j++) if (g[j] < 0) g[j] = r.kies(P.wS, P.tS);
      const o = SB.tumbles(r, P, g, false, null);
      t.add(o.tumble / 100); sp.add(SB.lollyH(T, o.sc) / 100); tr.add(o.sc >= T.gratis.trigger ? 1 : 0);
    }
    Tm += P0[s] * t.m; Sm += P0[s] * sp.m; PT += P0[s] * tr.m; Tv += P0[s] ** 2 * t.se ** 2; Sv += P0[s] ** 2 * sp.se ** 2; PTv += P0[s] ** 2 * tr.se ** 2;
  }
  const balGem = T.bal.waarden.reduce((a, [v, w]) => a + v * w, 0) / P.bt;
  const X = stat(), rho = stat(), NF = Math.round(8e5 * F);
  for (let i = 0; i < NF; i++) { const s = SB.gratisSpin(r, P, null); X.add(s.tumble > 0 ? s.tumble / 100 * (s.nb > 0 ? s.nb * balGem : 1) : 0); rho.add(s.sc >= T.gratis.erbijBij ? 1 : 0); }
  const EN = T.gratis.start / (1 - T.gratis.erbij * rho.m), Bu = EN * X.m;
  const A = stat(), NB = Math.round(6e4 * F);
  for (let i = 0; i < NB; i++) { const t = SB.gratis(r, P, 1e15, null).tot; A.add(Math.max(0, t - cap) / 100); }
  const B = Bu - A.m, rtp = Tm + Sm + PT * B;
  const seB = Math.sqrt((EN * X.se) ** 2 + A.se ** 2), se = Math.sqrt(Tv + Sv + (B * Math.sqrt(PTv)) ** 2 + (PT * seB) ** 2);
  const kb = stat(); for (let i = 0; i < Math.round(8e4 * F); i++) {
    const g = SB.koopLollys(r, P, SB.basisRooster(r, P)); const s = SB.tumbles(r, P, g, false, null); kb.add((s.tumble + SB.lollyH(T, s.sc)) / 100);
  }
  const koop = (kb.m + B) / T.koopPrijs, koopSe = Math.sqrt(kb.se ** 2 + seB ** 2) / T.koopPrijs;
  return { rtp, se, basis: Tm, lollys: Sm, bonusDeel: PT * B, bonusEen_op: 1 / PT, bonusGem: B, spinsGem: EN, balGem, afkapPerBonus: A.m, koop, koopSe, koopPrijs: T.koopPrijs };
}

// motor tegen rekenmodel: elk deel binnen 4 standaardfouten
function controle(F) {
  const r = stroom('controle'), uit = {}, fout = [];
  const chk = (naam, s, ex) => { const z = Math.abs(s.m - ex) / s.se; uit[naam] = { sim: s.m, se: s.se, exact: ex, z }; if (!(z <= 4)) fout.push(naam + ': motor ' + s.m.toFixed(4) + ' tegen exact ' + ex.toFixed(4) + ' (z = ' + z.toFixed(2) + ')'); };
  const tv = D.visdief, PV = VD.voorbereid(tv), ev = E.visdief(tv);
  const b = stat(); for (let i = 0; i < Math.round(8e5 * F); i++) b.add(VD.spin(r, PV, false).win / 100); chk('Visdief basisspel', b, ev.basis);
  const tva = JSON.parse(JSON.stringify(tv)); tva.boei = tv.ante.p / 10; const eva = E.visdief(tva);
  const ba = stat(), bk = stat(); for (let i = 0; i < Math.round(8e5 * F); i++) { const sp = VD.spin(r, PV, false, true); ba.add(sp.win / 100); bk.add(sp.sc >= 3 ? 1 : 0); }
  chk('Visdief ante basisspel', ba, eva.basis); chk('Visdief ante bonuskans', bk, 1 / eva.bonusEen_op);
  const t1 = JSON.parse(JSON.stringify(tv)); t1.bonus.perRonde = 99; const P1 = VD.voorbereid(t1), e1 = E.visdief(t1);
  const f = stat(); for (let i = 0; i < Math.round(1.2e5 * F); i++) f.add(VD.gratis(r, P1, E.startSpins(t1, 3), 1e15, null).tot / 100); chk('Visdief bonus, alleen ronde 1', f, e1.B[3]);
  const td = D.draak, PD = DR.voorbereid(td), ed = E.draak(td);
  const d = stat(); for (let i = 0; i < Math.round(8e5 * F); i++) d.add(DR.spin(r, PD, null).win / 100); chk('Draak basisspel', d, ed.basis);
  const g = stat(); for (let i = 0; i < Math.round(1.2e5 * F); i++) g.add(DR.gratis(r, PD, 1e15, null).tot / 100); chk('Draak gratis spins', g, ed.fsGem);
  const h = stat(); for (let i = 0; i < Math.round(1.2e5 * F); i++) { const s = DR.spin(r, PD, 'munten'); h.add(DR.munten(r, PD, DR.beginMunten(PD, s.g), 1e15, null).tot / 100); }
  chk('Draak muntenbonus (koop)', h, ed.koopMuntenGem);
  return { uit, fout };
}

// afkap door de max win bij Visdief en Draak (exact deel min E[(T − max)+]), met de motor
function afkap(F) {
  const r = stroom('afkap'), uit = {};
  const tv = D.visdief, PV = VD.voorbereid(tv), ev = E.visdief(tv), cap = tv.maxWin * 100;
  const a = stat(); const NB = Math.round(2e5 * Math.max(1, F));   // ook bij --snel genoeg bonussen om de grens te raken
  for (let i = 0; i < NB; i++) {
    const u = fractie(r), sc = u < ev.kansBoei[3] ? 3 : u < ev.kansBoei[3] + ev.kansBoei[4] ? 4 : 5;
    const t = VD.gratis(r, PV, E.startSpins(tv, sc), 1e15, null).tot; a.add(Math.max(0, t - cap) / 100);
  }
  uit.visdief = { perBonus: a.m, se: a.se, rtp: -a.m / ev.bonusEen_op, rtpSe: a.se / ev.bonusEen_op };
  const td = D.draak, PD = DR.voorbereid(td), ed = E.draak(td), cd = td.maxWin * 100; const b = stat();
  for (let i = 0; i < Math.round(8e4 * Math.max(1, F)); i++) { const t = DR.gratis(r, PD, 1e15, null).tot; b.add(Math.max(0, t - cd) / 100); }
  uit.draak = { perBonus: b.m, se: b.se, rtp: -b.m / ed.fsEen_op, rtpSe: b.se / ed.fsEen_op };
  return uit;
}

// gevoel en motor als geheel: hele rondes met de motor (dezelfde ronde() als start() gebruikt)
function gevoel(naam, M, T, N, maxWin) {
  const P = M.voorbereid(T), r = stroom('gevoel-' + naam); let s = 0, s2 = 0, raak = 0, meer = 0, max = 0; const bon = [];
  for (let i = 0; i < N; i++) {
    const x = M.ronde(r, P, null, null); const t = x.tot / 100; s += t; s2 += t * t; if (t > 0) raak++; if (t > 1) meer++; if (x.bon) bon.push(t); if (t >= maxWin) max++;
  }
  bon.sort((a, b) => a - b); const q = f => bon[Math.min(bon.length - 1, Math.floor(f * bon.length))]; const m = s / N, sd = Math.sqrt(s2 / N - m * m);
  return { rondes: N, rtpSim: m, se: sd / Math.sqrt(N), sigma: sd, raak: raak / N, meerDanInzet: meer / N, bonusEen_op: N / bon.length, bonusMediaan: q(.5), bonusP90: q(.9), bonusP99: q(.99), maxWin: max };
}

function alles(F) {
  const t0 = Date.now();
  const z1 = suikerbaron('1', F), z2 = suikerbaron('2', F), zb = Object.assign({}, z1);
  for (const k of ['rtp', 'basis', 'lollys', 'bonusDeel', 'bonusEen_op', 'bonusGem', 'spinsGem', 'afkapPerBonus', 'koop']) zb[k] = (z1[k] + z2[k]) / 2;
  zb.se = Math.sqrt(z1.se ** 2 + z2.se ** 2) / 2; zb.koopSe = Math.sqrt(z1.koopSe ** 2 + z2.koopSe ** 2) / 2; zb.runs = [z1.rtp, z2.rtp];
  // ante: zelfde rekenmodel met de lolly van de ante, gedeeld door wat de ante kost
  const TA = JSON.parse(JSON.stringify(D.suikerbaron)); TA.lolly.w = TA.ante.lolly;
  const za = suikerbaron('ante', F, TA), zaf = D.suikerbaron.ante.prijs / 100;
  zb.ante = za.rtp / zaf; zb.anteSe = za.se / zaf; zb.anteEen_op = za.bonusEen_op; zb.antePrijs = D.suikerbaron.ante.prijs;
  const ev = E.visdief(D.visdief), ed = E.draak(D.draak), af = afkap(F), ctl = controle(F);
  // Visdief ante: exact met de boeikans van de ante (968 op 10.000), afkap per bonus zoals zonder ante
  const VA = JSON.parse(JSON.stringify(D.visdief)); VA.boei = D.visdief.ante.p / 10; const eva = E.visdief(VA), vaf = D.visdief.ante.prijs / 100;
  const vd = {
    ante: (eva.rtp - af.visdief.perBonus / eva.bonusEen_op) / vaf, anteZonderGrens: eva.rtp / vaf, anteEen_op: eva.bonusEen_op, antePrijs: D.visdief.ante.prijs,
    rtp: ev.rtp + af.visdief.rtp, se: af.visdief.rtpSe, rtpZonderGrens: ev.rtp, afkap: af.visdief.rtp, koop: ev.koop * (1 + af.visdief.rtp / ev.rtp), koopPrijs: D.visdief.koop.prijs,
    basis: ev.basis, bonusDeel: ev.bonusDeel, bonusEen_op: ev.bonusEen_op, bonusGem: ev.bonusGem, ronde2: ev.ronde2, ronde3: ev.ronde3, ronde4: ev.ronde4
  };
  const dr = {
    rtp: ed.rtp + af.draak.rtp, se: af.draak.rtpSe, rtpZonderGrens: ed.rtp, afkap: af.draak.rtp, koopFs: ed.koopFs, koopMunten: ed.koopMunten, koopPrijzen: D.draak.koop,
    basis: ed.basis, fsDeel: ed.fsDeel, muntDeel: ed.muntDeel, fsEen_op: ed.fsEen_op, fsGem: ed.fsGem, muntEen_op: ed.muntEen_op, muntGem: ed.muntGem, megaEen_opSpins: ed.megaEen_opSpins
  };
  const G = Math.round(4e5 * F);
  const gv = { suikerbaron: gevoel('zoet', SB, D.suikerbaron, G, 5000), visdief: gevoel('vis', VD, D.visdief, G, 10000), draak: gevoel('draak', DR, D.draak, G, 2000) };
  // hele rondes van de motor tegen het rekenmodel (de staart maakt de foutmarge groot, maar elke afwijking in de regels valt op)
  const tegen = { suikerbaron: zb.rtp, visdief: vd.rtp, draak: dr.rtp };
  for (const n in gv) {
    const g = gv[n], z = Math.abs(g.rtpSim - tegen[n]) / Math.sqrt(g.se ** 2 + (n === 'suikerbaron' ? zb.se ** 2 : 0));
    ctl.uit[n + ' hele rondes'] = { sim: g.rtpSim, se: g.se, exact: tegen[n], z };
    if (!(z <= 4)) ctl.fout.push(n + ' hele rondes: motor ' + g.rtpSim.toFixed(4) + ' tegen model ' + tegen[n].toFixed(4));
  }
  return { suikerbaron: zb, visdief: vd, draak: dr, gevoel: gv, controle: ctl, sec: (Date.now() - t0) / 1000 };
}

if (require.main === module) {
  const S = H.schaal(process.argv);
  const u = alles(S.F);
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(u));
  else console.log(JSON.stringify(u, (k, v) => typeof v === 'number' ? +v.toPrecision(6) : v, 1));
}
module.exports = { suikerbaron, controle, afkap, gevoel, alles };
