// E4 · Soorten voertuigen: maten (04 §4, FEITEN §7.7) en rijgedrag (04 §7.2). Alleen data; draait in de browser en in Node.
// Zijprofiel in (s, y): s langs de lengte (+ = voorkant), y omhoog vanaf de weg. Het model kijkt lokaal naar −z (z = −s).
//   L lengte · B breedte · H hoogte · r wielstraal · wb wielbasis · fo overhang voor · gc bodemvrijheid
//   yb gordellijn (onderkant ramen) · yf voorkant motorkap · yt hoogte kofferklep/achterkant
//   sw voet voorruit · srf dak voor · srr dak achter · srb voet achterruit · zij: zijramen van s tot s (bestelbus) · achterRuit
// Rijgedrag (04 §7.2): a0 (m/s²), vmax (km/u), nul50 (s), rem (m/s²), ay (m/s²), Kg; massa (kg) voor botsen.
// De tabel in 04 geeft zowel a0 als 0-50; ze spreken elkaar licht tegen (met rol- en luchtweerstand haalt a0 = 6,0 geen
// 2,4 s). 0-50 is de eis van M4 en geldt daarom: `rijden.js` rekent a0 bij het laden zo uit dat 0-50 klopt (a0 is de
// ondergrens).
export const SOORTEN = {
  stadsauto:    { klasse: 'auto', L: 3.60, B: 1.65, H: 1.50, r: 0.29, wb: 2.40, fo: 0.62, gc: 0.14, yb: 0.90, yf: 0.80, yt: 0.95, sw: 0.86, srf: 0.22, srr: -1.42, srb: -1.72,
    a0: 5.2, vmax: 130, nul50: 2.8, rem: 9, ay: 10, Kg: 12, massa: 1000, oog: 1.16 },
  hatchback:    { klasse: 'auto', L: 4.20, B: 1.79, H: 1.47, r: 0.315, wb: 2.60, fo: 0.85, gc: 0.14, yb: 0.90, yf: 0.78, yt: 0.95, sw: 0.78, srf: 0.08, srr: -1.62, srb: -1.98,
    a0: 6.0, vmax: 150, nul50: 2.4, rem: 9, ay: 11, Kg: 12, massa: 1250, oog: 1.14 },
  sedan:        { klasse: 'auto', L: 4.75, B: 1.83, H: 1.45, r: 0.33, wb: 2.85, fo: 0.95, gc: 0.14, yb: 0.92, yf: 0.80, yt: 0.98, sw: 0.72, srf: 0.02, srr: -1.08, srb: -1.62,
    a0: 6.2, vmax: 165, nul50: 2.3, rem: 9, ay: 10.5, Kg: 11, massa: 1450, oog: 1.12 },
  stationwagen: { klasse: 'auto', L: 4.70, B: 1.83, H: 1.50, r: 0.33, wb: 2.80, fo: 0.92, gc: 0.15, yb: 0.92, yf: 0.80, yt: 0.98, sw: 0.74, srf: 0.04, srr: -2.12, srb: -2.30,
    a0: 5.9, vmax: 160, nul50: 2.5, rem: 9, ay: 10, Kg: 11, massa: 1500, oog: 1.14 },
  suv:          { klasse: 'auto', L: 4.55, B: 1.87, H: 1.66, r: 0.36, wb: 2.70, fo: 0.90, gc: 0.20, yb: 1.04, yf: 0.96, yt: 1.08, sw: 0.80, srf: 0.12, srr: -1.96, srb: -2.18,
    a0: 5.6, vmax: 150, nul50: 2.6, rem: 8.5, ay: 9, Kg: 10, massa: 1850, oog: 1.30 },
  bestelbus:    { klasse: 'auto', L: 5.05, B: 2.03, H: 1.97, r: 0.34, wb: 3.25, fo: 0.85, gc: 0.18, yb: 1.04, yf: 0.96, yt: 1.04, sw: 1.66, srf: 0.98, srr: -2.50, srb: -2.525,
    zij: [0.35, 1.66], achterRuit: false, a0: 4.2, vmax: 130, nul50: 3.5, rem: 7.5, ay: 7.5, Kg: 9, massa: 2100, oog: 1.42 },
  sportwagen:   { klasse: 'auto', L: 4.45, B: 1.86, H: 1.28, r: 0.33, wb: 2.60, fo: 0.95, gc: 0.11, yb: 0.78, yf: 0.62, yt: 0.86, sw: 0.42, srf: -0.30, srr: -0.98, srb: -1.66,
    a0: 8.5, vmax: 210, nul50: 1.7, rem: 11, ay: 13, Kg: 14, massa: 1400, oog: 0.98 },
  scooter:      { klasse: 'twee', L: 1.87, B: 0.74, H: 1.15, r: 0.22, wb: 1.30, fo: 0.30, gc: 0.12,
    a0: 4.5, vmax: 45, rem: 6, ay: 7, Kg: 16, massa: 130 },
  fiets:        { klasse: 'twee', L: 1.85, B: 0.62, H: 1.05, r: 0.34, wb: 1.10, fo: 0.37, gc: 0.0,
    a0: 2.2, vmax: 22, vsprint: 27, rem: 4.5, ay: 5, Kg: 18, massa: 95, fiets: true },
};
export const AUTO_SOORTEN = ['stadsauto', 'hatchback', 'sedan', 'stationwagen', 'suv', 'bestelbus', 'sportwagen'];
// hoe vaak elk type rijdt (straatbeeld)
export const AUTO_GEWICHT = { stadsauto: 22, hatchback: 26, sedan: 16, stationwagen: 14, suv: 11, bestelbus: 8, sportwagen: 3 };

// Lak (04 §7.1): straatgewichten grijs 24, zwart 20, wit 18, blauw 12, zilver 10, rood 7, groen 4, overig 5 (%). sRGB.
export const LAK = [
  ['#5d6166', 12], ['#7a7f86', 12], ['#17181b', 20], ['#e8e8e4', 18], ['#1f3a6b', 7], ['#3c5f8f', 5], ['#b8bcc2', 10],
  ['#8e1b1b', 7], ['#24452f', 4], ['#c99a2e', 2], ['#6b3a2a', 2], ['#d8cfb8', 1],
];
export const FIETS_LAK = [['#1a1c20', 30], ['#2d4d3a', 14], ['#6a1f24', 12], ['#2a3d63', 14], ['#d9d3c4', 10], ['#7a7f86', 12], ['#b04a2a', 8]];

export const KMU = 1 / 3.6;
export function kies(tabel, x) {
  let som = 0; for (const [, w] of tabel) som += w;
  let r = x * som; for (const [k, w] of tabel) { r -= w; if (r < 0) return k; }
  return tabel[tabel.length - 1][0];
}
export function kiesGewicht(obj, x) { return kies(Object.entries(obj), x); }
