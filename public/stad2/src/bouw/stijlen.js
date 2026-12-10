// Stijlen als data (04 §5.8). Voor E1 alleen het Amsterdamse grachtenpand; vanaf E6 komt dit uit bron/stad2/stijlen.json.
// Lagen van de tegelarray (tex: 64 × 64 per laag = 4 × 4 m, 16 texels/m), grijs getekend, kleur uit de vertexkleur.
export const LAAG = { effen: 0, baksteen: 1, pleister: 2, dak: 3, klinker: 4, tegel: 5, kade: 6, blad: 7, hout: 8, asfalt: 9 };
export const AANTAL_LAGEN = 10;

// Maten in meters (04 §4); albedo binnen lineair 0,03-0,80 (04 §5.3)
export const AMS = {
  naam: 'ams',
  breedte: [5.25, 8.0],
  lagen: [3, 6],
  diep: [12, 18],
  bg: 3.75,            // hoogte begane grond grachtenpand
  verdieping: 3.0,
  bekroning: { lijst: 45, hals: 25, klok: 15, trap: 15 },
  raam: { b: 1.125, bg: 2.25, verd: 2.0, derde: 1.75, top: [0.875, 1.25], dagkant: 0.16, kozijn: 0.07 },
  deur: { b: 1.0, h: 2.125 },
  baksteen: ['#a5503a', '#8a3d2c', '#7a4532', '#9c5e3e', '#5e3a30', '#b0603e', '#6e4a3c'],
  pleister: ['#e9e0cc', '#dccb9f', '#c8d0c6', '#e0d4bc'],
  kozijn: ['#e4ded0', '#e4ded0', '#e4ded0', '#2f4a3a'],
  deurKleur: ['#1e3a2c', '#2a2420', '#5a1e1e', '#1f2c44', '#2c3430'],
  dak: ['#4a4a50', '#3e4046', '#5a3a30', '#44464c'],
  wit: '#e4ded0', steen: '#cfc8b8', plint: '#3b3d40', dagkant: '#b9b1a3',
  glas: ['#3a4654', '#323d4a', '#435060'],
  luifel: ['#2a5a3a', '#7a2a24', '#22344e'],
};
