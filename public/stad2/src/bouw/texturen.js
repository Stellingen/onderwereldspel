// Pixeltexturen (04 §5.2): één DataArrayTexture met lagen van 64 × 64 (4 × 4 m, 16 texels/m), grijs getekend; de kleur
// komt uit de vertexkleur, de laag uit `aLaag`. Voor E1 in de browser getekend; vanaf E2 komt dit uit tex/tegels.png.
// Waarden staan lineair in de textuur (geen sRGB-omzetting nodig in de shader). Plus het ruitmasker voor het glas.
import * as THREE from '../../vendor/three.module.min.js';
import { LAAG, AANTAL_LAGEN } from './stijlen.js';
import { zaad } from './gb.js';

const N = 64;
const lin = v => { const c = Math.max(0, Math.min(255, v)) / 255; return Math.round(255 * (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))); };

function teken(laag, r) {
  // grijswaarden in sRGB 0..255 per texel
  const g = new Float32Array(N * N).fill(230);
  const rect = (x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g[((j + N) % N) * N + ((i + N) % N)] = v; };
  switch (laag) {
    case LAAG.baksteen: // lagen van 2 px steen + 1 px voeg (±19 cm), halfsteens verband
      rect(0, 0, N, N, 236);
      for (let y = 0, rij = 0; y < N; y += 3, rij++) for (let x = (rij % 2) * 3 - 3; x < N; x += 6) {
        const v = 168 + r() * 40 - (r() < 0.08 ? 30 : 0); rect(x, y, 5, 2, v); rect(x, y, 5, 1, v + 14);
      }
      break;
    case LAAG.pleister:
      rect(0, 0, N, N, 226); for (let i = 0; i < 260; i++) rect(r() * N | 0, r() * N | 0, 1 + (r() < .3), 1, 206 + r() * 36);
      break;
    case LAAG.dak:
      for (let y = 0; y < N; y += 4) for (let x = ((y / 4) % 2) * 2; x < N + 4; x += 4) { const v = 196 + r() * 22; rect(x, y, 4, 4, v); rect(x, y + 3, 4, 1, v * .8); rect(x + 3, y, 1, 3, v * .88); }
      break;
    case LAAG.klinker: // keperverband
      rect(0, 0, N, N, 168);
      for (let y = -4; y < N + 4; y += 2) for (let x = -4; x < N + 4; x += 4) {
        const k = ((x / 4 + y / 2) | 0) % 2, v = 198 + r() * 26;
        if (k) rect(x + 1, y, 3, 1, v); else rect(x, y, 1, 3, v);
      }
      break;
    case LAAG.tegel: // stoeptegels 30 × 30
      for (let y = 0; y < N; y += 5) for (let x = 0; x < N; x += 5) { const v = 214 + r() * 14; rect(x, y, 5, 5, v); rect(x, y + 4, 5, 1, v - 24); rect(x + 4, y, 1, 4, v - 24); }
      break;
    case LAAG.kade:
      rect(0, 0, N, N, 140);
      for (let y = 0; y < N; y += 3) for (let x = (y % 6 ? 2 : 0); x < N; x += 4) rect(x, y, 3, 2, 190 + r() * 45);
      break;
    case LAAG.blad:
      rect(0, 0, N, N, 200);
      for (let i = 0; i < 900; i++) { const q = r(); rect(r() * N | 0, r() * N | 0, 2, 2, q < .3 ? 150 : q < .55 ? 225 : q < .7 ? 120 : q < .78 ? 250 : 200); }
      break;
    case LAAG.hout:
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) g[y * N + x] = 190 + 25 * Math.sin(y * .7 + Math.sin(x * .2) * 2) + r() * 10;
      break;
    case LAAG.asfalt:
      rect(0, 0, N, N, 200); for (let i = 0; i < 700; i++) rect(r() * N | 0, r() * N | 0, 1, 1, 170 + r() * 60);
      break;
    case LAAG.gevel1: // LOD1-gevel: één raamvak per as en verdieping (raam ±50% van de as, kozijn licht, glas donker)
      rect(0, 0, N, N, 214); for (let i = 0; i < 90; i++) rect(r() * N | 0, r() * N | 0, 2, 1, 196 + r() * 30);
      rect(17, 10, 30, 44, 236); rect(20, 13, 24, 38, 72); rect(20, 33, 24, 2, 236); rect(31, 13, 2, 38, 236); rect(15, 8, 34, 3, 246);
      break;
    case LAAG.tuin: // gras met wat grind en donkere plekken
      rect(0, 0, N, N, 176); for (let i = 0; i < 700; i++) { const q = r(); rect(r() * N | 0, r() * N | 0, 1 + (q < .2), 1, q < .5 ? 150 : q < .85 ? 196 : 220); }
      break;
    case LAAG.kademuur: // natuursteen in lagen van 0,5 m, onderaan algen (komt uit de vertexkleur)
      rect(0, 0, N, N, 150);
      for (let y = 0, rij = 0; y < N; y += 8, rij++) for (let x = (rij % 2) * 6 - 6; x < N; x += 12) { const v = 186 + r() * 36; rect(x + 1, y + 1, 11, 7, v); rect(x + 1, y + 1, 11, 1, v + 16); }
      break;
    default: // effen: heel lichte ruis zodat grote vlakken niet plastic ogen
      rect(0, 0, N, N, 238); for (let i = 0; i < 120; i++) rect(r() * N | 0, r() * N | 0, 1, 1, 226 + r() * 18);
  }
  return g;
}

export function maakTegels() {
  const data = new Uint8Array(N * N * 4 * AANTAL_LAGEN), r = zaad(7);
  for (let l = 0; l < AANTAL_LAGEN; l++) {
    const g = teken(l, r), o = l * N * N * 4;
    for (let i = 0; i < N * N; i++) { const v = lin(g[i]); data[o + i * 4] = v; data[o + i * 4 + 1] = v; data[o + i * 4 + 2] = v; data[o + i * 4 + 3] = 255; }
  }
  const t = new THREE.DataArrayTexture(data, N, N, AANTAL_LAGEN);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = 1;
  t.needsUpdate = true;
  t.userData.bytes = Math.round(data.length * 1.33);
  return t;
}

// ruitmasker 16 × 16: roede (1 px aan elke kant, samen 2 px tussen twee vakken) in het rode kanaal
export function maakRuit() {
  const n = 16, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const rand = x === 0 || y === 0 || x === n - 1 || y === n - 1 ? 255 : 0, o = (y * n + x) * 4;
    data[o] = rand; data[o + 1] = rand; data[o + 2] = rand; data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; t.userData.bytes = Math.round(data.length * 1.33);
  return t;
}
