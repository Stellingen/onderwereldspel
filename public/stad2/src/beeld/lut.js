// Kleurcorrectie als LUT die JavaScript bakt (04 §5.6, b04 §5). De LUT werkt op de beeldwaarde ná Khronos Neutral en ná
// de sRGB-codering (dus 16³ is genoeg zonder banden in het donker) en geeft de uiteindelijke sRGB-kleur.
//   lut.bak(param, n) → Uint8Array (n³ × 4), param = { warmte, verz, con, nachtblauw }
// 16³ kost ±0,2 ms; 32³ hoort in de worker (E5).
import * as THREE from '../../vendor/three.module.min.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const klem = x => x < 0 ? 0 : x > 1 ? 1 : x;

export function bak(p, n = 16, uit = new Uint8Array(n * n * n * 4)) {
  const w = p.warmte || 0, s = p.verz ?? 1, c = p.con ?? 1, nb = p.nachtblauw || 0;
  let o = 0;
  for (let bi = 0; bi < n; bi++) for (let gi = 0; gi < n; gi++) for (let ri = 0; ri < n; ri++) {
    let r = ri / (n - 1), g = gi / (n - 1), b = bi / (n - 1);
    // warmte: rood op, blauw af (± 5% bij 0,10)
    r *= 1 + 0.5 * w; b *= 1 - 0.5 * w;
    // gesplitste tint: schaduw iets koel, licht iets warm
    let l = 0.2126 * r + 0.7152 * g + 0.0722 * b; const t = sm(0.2, 0.75, l);
    r *= 0.97 + 0.06 * t; g *= 0.99 + 0.01 * t; b *= 1.04 - 0.08 * t;
    // verzadiging
    l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = l + (r - l) * s; g = l + (g - l) * s; b = l + (b - l) * s;
    // contrast rond het midden
    r = (r - 0.5) * c + 0.5; g = (g - 0.5) * c + 0.5; b = (b - 0.5) * c + 0.5;
    // nachtblauw: het donker schuift naar blauwgrauw (lift)
    if (nb > 0) { const d = 1 - klem(l * 2.2); r += nb * 0.010 * d; g += nb * 0.022 * d; b += nb * 0.060 * d; }
    uit[o++] = Math.round(klem(r) * 255); uit[o++] = Math.round(klem(g) * 255); uit[o++] = Math.round(klem(b) * 255); uit[o++] = 255;
  }
  return uit;
}

export function maakLut(n = 16) {
  const data = new Uint8Array(n * n * n * 4);
  const tex = new THREE.Data3DTexture(data, n, n, n);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.ClampToEdgeWrapping; tex.generateMipmaps = false; tex.unpackAlignment = 1;
  return {
    tex, n,
    bak(param) { bak(param, n, data); tex.needsUpdate = true; },
  };
}
