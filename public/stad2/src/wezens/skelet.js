// Het skelet van een 3D-persoon (04 §6.1): 15 botten, koppen in meters uit `spec.maten` van het personagemodel
// (gedeeld/persoon/persoon.js, PERSOON.SKELET). Rustpose: rechtop, armen licht van het lijf, voorkant −z, rechts = +x.
// Draait zonder THREE (ook in Node voor de tests).
//   botKoppen(spec) → [[x, y, z] × 15] in modelruimte (voeten op y = 0)
export const BOT = { bekken: 0, romp: 1, hoofd: 2, bovenarmL: 3, bovenarmR: 4, onderarmL: 5, onderarmR: 6, handL: 7, handR: 8,
  bovenbeenL: 9, bovenbeenR: 10, onderbeenL: 11, onderbeenR: 12, voetL: 13, voetR: 14 };
export const BOT_NAMEN = Object.keys(BOT);
export const OUDER = [-1, 0, 1, 1, 1, 3, 4, 5, 6, 0, 0, 9, 10, 11, 12];
export const AANTAL = 15;
// het hoofd is iets groter dan echt (stijlbesluit §1: ±6,5 hoofden); de kruin blijft op de lengte uit het model
export const HOOFD_SCHAAL = 1.06;

export function maatVan(spec) {
  const m = spec.maten, P = m.punten, Z = m.zone, D = m.diepte, s = m.s;
  const fig = spec.lijf.figuur, vrouw = fig === 'v' ? 1 : fig === 'n' ? 0.5 : 0;
  return {
    P, Z, D, s, vrouw, lengte: m.lengte, hoofdB: m.hoofdBreedte * HOOFD_SCHAAL,
    schouderX: 0.178 * Z.schouder,         // schoudergewricht
    heupX: 0.088 * Z.heup,                 // heupgewricht
    armUit: 0.016,                         // elleboog iets van het lijf af
  };
}

export function botKoppen(spec) {
  const M = maatVan(spec), P = M.P, sx = M.schouderX, hx = M.heupX;
  const k = new Array(AANTAL);
  k[BOT.bekken] = [0, P.heup + 0.02, 0];
  k[BOT.romp] = [0, P.heup + 0.09, 0];
  k[BOT.hoofd] = [0, P.nekbasis, 0];
  for (const [kant, f] of [['L', -1], ['R', 1]]) {
    k[BOT['bovenarm' + kant]] = [f * sx, P.schouder, 0.005];
    k[BOT['onderarm' + kant]] = [f * (sx + M.armUit), P.elleboog, 0.012];
    k[BOT['hand' + kant]] = [f * (sx + M.armUit * 1.6), P.pols, 0.0];
    k[BOT['bovenbeen' + kant]] = [f * hx, P.heup, 0];
    k[BOT['onderbeen' + kant]] = [f * hx * 0.97, P.knie, 0];
    k[BOT['voet' + kant]] = [f * hx * 0.95, P.enkel, 0];
  }
  return k;
}

// lengtes die de IK gebruikt (heup → knie → enkel), per persoon
export function beenMaten(spec) {
  const k = botKoppen(spec);
  const L1 = k[BOT.bovenbeenL][1] - k[BOT.onderbeenL][1], L2 = k[BOT.onderbeenL][1] - k[BOT.voetL][1];
  return { L1, L2, heup: k[BOT.bovenbeenL][1], enkel: k[BOT.voetL][1], heupX: Math.abs(k[BOT.bovenbeenL][0]) };
}
