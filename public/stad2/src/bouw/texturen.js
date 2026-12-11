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
    case LAAG.baksteen: // lagen van 2 px steen + 1 px voeg (±19 cm), halfsteens verband; zacht contrast (E2b: geen moiré op afstand)
      rect(0, 0, N, N, 212);
      for (let y = 0, rij = 0; y < N; y += 3, rij++) for (let x = (rij % 2) * 3 - 3; x < N; x += 6) {
        const v = 188 + r() * 18 - (r() < 0.06 ? 14 : 0); rect(x, y, 5, 2, v); rect(x, y, 5, 1, v + 6);
      }
      break;
    case LAAG.pleister:
      rect(0, 0, N, N, 226); for (let i = 0; i < 200; i++) rect(r() * N | 0, r() * N | 0, 1 + (r() < .3), 1, 214 + r() * 22);
      break;
    case LAAG.dak: // gegolfde pannen: rijen van 4 px (25 cm), per pan een bol profiel, onderrand iets donkerder; zacht
      for (let y = 0; y < N; y += 4) {
        const sh = ((y / 4) % 2) * 2;
        for (let x = 0; x < N; x += 4) {
          const v = 214 + r() * 10, prof = [8, 6, -2, -8];
          for (let i = 0; i < 4; i++) { rect(x + sh + i, y, 1, 3, v + prof[i]); rect(x + sh + i, y + 3, 1, 1, v + prof[i] - 16); }
        }
      }
      break;
    case LAAG.klinker: // keperverband, rustig: voeg dicht bij de steen
      rect(0, 0, N, N, 194);
      for (let y = -4; y < N + 4; y += 2) for (let x = -4; x < N + 4; x += 4) {
        const k = ((x / 4 + y / 2) | 0) % 2, v = 210 + r() * 12;
        if (k) rect(x + 1, y, 3, 1, v); else rect(x, y, 1, 3, v);
      }
      break;
    case LAAG.tegel: // stoeptegels 50 × 50 (8 px, past precies in de laag), smalle voeg, weinig verschil per tegel
      for (let y = 0; y < N; y += 8) for (let x = 0; x < N; x += 8) {
        const v = 220 + r() * 8; rect(x, y, 8, 8, v); rect(x, y + 7, 8, 1, v - 14); rect(x + 7, y, 1, 7, v - 14);
        for (let i = 0; i < 3; i++) rect(x + (r() * 7 | 0), y + (r() * 7 | 0), 1, 1, v - 6 + r() * 10);
      }
      break;
    case LAAG.kade: // hardstenen kadeband: grote platen van 1 m
      rect(0, 0, N, N, 206);
      for (let y = 0; y < N; y += 16) for (let x = (y % 32 ? 8 : 0) - 16; x < N; x += 16) { const v = 206 + r() * 14; rect(x, y, 16, 16, v); rect(x, y + 15, 16, 1, v - 22); rect(x + 15, y, 1, 15, v - 22); }
      for (let i = 0; i < 160; i++) rect(r() * N | 0, r() * N | 0, 1, 1, 196 + r() * 24);
      break;
    case LAAG.blad:
      rect(0, 0, N, N, 200);
      for (let i = 0; i < 900; i++) { const q = r(); rect(r() * N | 0, r() * N | 0, 2, 2, q < .3 ? 150 : q < .55 ? 225 : q < .7 ? 120 : q < .78 ? 250 : 200); }
      break;
    case LAAG.hout:
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) g[y * N + x] = 190 + 25 * Math.sin(y * .7 + Math.sin(x * .2) * 2) + r() * 10;
      break;
    case LAAG.asfalt:
      rect(0, 0, N, N, 204); for (let i = 0; i < 500; i++) rect(r() * N | 0, r() * N | 0, 1, 1, 190 + r() * 28);
      break;
    case LAAG.gevel1: // LOD1-gevel: één raamvak per as en verdieping (raam ±50% van de as, kozijn licht, glas donker)
      rect(0, 0, N, N, 214); for (let i = 0; i < 90; i++) rect(r() * N | 0, r() * N | 0, 2, 1, 196 + r() * 30);
      rect(17, 10, 30, 44, 236); rect(20, 13, 24, 38, 72); rect(20, 33, 24, 2, 236); rect(31, 13, 2, 38, 236); rect(15, 8, 34, 3, 246);
      break;
    case LAAG.tuin: // gras met wat grind en donkere plekken
      rect(0, 0, N, N, 186); for (let i = 0; i < 600; i++) { const q = r(); rect(r() * N | 0, r() * N | 0, 1 + (q < .2), 1, q < .5 ? 170 : q < .85 ? 198 : 212); }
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
  // dichtbij scherpe texels, op afstand gemiddeld (lineair tussen en binnen de mipniveaus): geen ruis of moiré in welke camera ook
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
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
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; t.userData.bytes = Math.round(data.length * 1.33);
  return t;
}
