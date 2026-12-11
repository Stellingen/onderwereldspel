// Stijlen als data (04 §5.8). Voor E1 alleen het Amsterdamse grachtenpand; vanaf E6 komt dit uit bron/stad2/stijlen.json.
// Lagen van de tegelarray (tex: 64 × 64 per laag = 4 × 4 m, 16 texels/m), grijs getekend, kleur uit de vertexkleur.
export const LAAG = { effen: 0, baksteen: 1, pleister: 2, dak: 3, klinker: 4, tegel: 5, kade: 6, blad: 7, hout: 8, asfalt: 9,
  gevel1: 10, tuin: 11, kademuur: 12 };
// gevel1 = één raamvak van een LOD1-gevel (u = één as, v = één verdieping); tuin = gras met grind; kademuur = natuursteen
export const AANTAL_LAGEN = 13;

// Wegprofielen (04 §3.3), banden van de gevelkant naar de andere kant. y = hoogte van het vlak, laag = textuurlaag,
// soort: stoep | rijbaan | parkeer | kade | steeg | dek | muur. Een vak met `spiegel` draait de volgorde om (gevel rechts).
// props: wat bouw.js langs de weg zet, op afstand d van de gevelkant, om de `om` meter.
export const PROFIELEN = {
  'grachtkade-ams': { banden: [
    { soort: 'stoep', b: 2.0, y: 0.12, laag: LAAG.tegel, kleur: '#cfc6b8' },
    { soort: 'rijbaan', b: 3.5, y: 0, laag: LAAG.klinker, kleur: '#8a6a5c' },
    { soort: 'parkeer', b: 2.2, y: 0, laag: LAAG.klinker, kleur: '#6e6058' },
    { soort: 'kade', b: 1.3, y: 0.1, laag: LAAG.kade, kleur: '#c4bcac' }],
    props: [{ soort: 'boom-iep', d: 6.6, om: 9.5, vrij: 5 }, { soort: 'lantaarn-ams', d: 8.3, om: 19, vrij: 3, licht: true },
      { soort: 'paaltje', d: 2.06, om: 1.6, vrij: 1.0 }, { soort: 'fiets', d: 7.6, om: 23, vrij: 6, schuin: true },
      { soort: 'lantaarn-gevel', d: 0.35, om: 21, vrij: 4, licht: true }] },   // E2b: ook licht aan de gevelkant
  'straat-ams': { banden: [
    { soort: 'stoep', b: 1.5, y: 0.12, laag: LAAG.tegel, kleur: '#cfc6b8' },
    { soort: 'rijbaan', b: 4.5, y: 0, laag: LAAG.klinker, kleur: '#8a6a5c' },
    { soort: 'stoep', b: 1.5, y: 0.12, laag: LAAG.tegel, kleur: '#cfc6b8' }],
    props: [{ soort: 'lantaarn-gevel', d: 0.35, om: 24, vrij: 4, licht: true }, { soort: 'paaltje', d: 1.56, om: 1.8, vrij: 1.2 }] },
  'steeg': { banden: [{ soort: 'steeg', b: 3.0, y: 0, laag: LAAG.klinker, kleur: '#7a675c' }],
    props: [{ soort: 'lantaarn-gevel', d: 0.3, om: 16, vrij: 3, licht: true }] },
  'stationsrak': { banden: [
    { soort: 'stoep', b: 5.25, y: 0.12, laag: LAAG.tegel, kleur: '#d2cabd' },
    { soort: 'rijbaan', b: 7.5, y: 0, laag: LAAG.asfalt, kleur: '#4a4a4e' },
    { soort: 'rijbaan', b: 1.5, y: 0.15, laag: LAAG.klinker, kleur: '#8a6a5c' },
    { soort: 'rijbaan', b: 7.5, y: 0, laag: LAAG.asfalt, kleur: '#4a4a4e' },
    { soort: 'stoep', b: 5.25, y: 0.12, laag: LAAG.tegel, kleur: '#d2cabd' }],
    props: [{ soort: 'lantaarn-ams', d: 4.4, om: 18, vrij: 3, licht: true }, { soort: 'boom-iep', d: 3.4, om: 12, vrij: 4 }] },
  'stationskade': { banden: [
    { soort: 'stoep', b: 4.0, y: 0.12, laag: LAAG.tegel, kleur: '#d2cabd' },
    { soort: 'rijbaan', b: 7.0, y: 0, laag: LAAG.asfalt, kleur: '#4a4a4e' },
    { soort: 'kade', b: 3.0, y: 0.1, laag: LAAG.kade, kleur: '#c4bcac' }],
    props: [{ soort: 'lantaarn-ams', d: 12.4, om: 20, vrij: 3, licht: true }, { soort: 'boom-iep', d: 12.0, om: 14, vrij: 5 }] },
  'brug-ams': { brug: true, banden: [
    { soort: 'muur', b: 0.5, y: 0.1, laag: LAAG.baksteen, kleur: '#8a4a36' },
    { soort: 'dek', b: 7.0, y: 0.1, laag: LAAG.klinker, kleur: '#8a6a5c' },
    { soort: 'muur', b: 0.5, y: 0.1, laag: LAAG.baksteen, kleur: '#8a4a36' }],
    dek: 1.30, borst: 0.95, props: [] },
};
export const PLEIN = { y: 0.12, laag: LAAG.tegel, kleur: '#d8cfc0' };
export const WATER = { noord: -1.4 };
export const TUIN = { y: 0.0, laag: LAAG.tuin, kleur: '#5f6a48' };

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
  // rode en grijsblauwe pannen, licht genoeg dat de bovenstand niet dichtslibt (E2b); van boven zie je vooral daken
  dak: ['#b0583e', '#a44e38', '#bc6a48', '#9a5a44', '#7c8a96', '#6e7c8a', '#8a96a0'],
  goot: '#3a3e42', schoorsteen: ['#8a4a36', '#7a4a3a', '#9a5a44'],
  wit: '#e4ded0', steen: '#cfc8b8', plint: '#3b3d40', dagkant: '#b9b1a3',
  glas: ['#3a4654', '#323d4a', '#435060'],
  luifel: ['#2a5a3a', '#7a2a24', '#22344e'],
};
