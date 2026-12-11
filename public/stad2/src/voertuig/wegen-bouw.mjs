#!/usr/bin/env node
// E4 · Rijstroken voor het verkeer, tijdelijk afgeleid uit de kaartbron (04 §3.4 stap 2 hoort in wereld/wegennet.js en
// kaart.json; zolang die er niet zijn bouwt dit script `voertuig/wegen.json`, zie docs/revamp/bouw/overleg/stad.md).
//   node public/stad2/src/voertuig/wegen-bouw.mjs [bron] [uit]
// Uitvoer: { stroken: [{ id, p: [x,z,…], max, soort: 'weg'|'bocht', knoop, volg: [id…], vak }], parkeer: [[x,z,ry]…] }
// - Banden uit het profiel (zelfde volgorde en spiegeling als scripts/stad2/bouw.js); een rijbaan < 4 m is eenrichting
//   (van → naar), 4-6 m tweerichting smal (±1,1 m), ≥ 6 m één strook per richting op een kwart van de band.
// - Op een knoop met ≥ 3 armen worden de stroken teruggeknipt (helft van de breedste andere arm + 1 m) en verbonden met een
//   kubische bocht; geen keren op dezelfde weg behalve als er niets anders is (eindknoop, plein).
// - Parkeervakken: om de 5,5 m op het midden van een parkeerband, 2 m vrij van de knopen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WORTEL = path.join(HIER, '..', '..', '..', '..');

// profielen: alleen wat het verkeer nodig heeft (breedtes gelijk aan bouw/stijlen.js PROFIELEN)
export async function laadProfielen() {
  const { PROFIELEN } = await import(new URL('../bouw/stijlen.js', import.meta.url).href).catch(() => ({ PROFIELEN: null }));
  return PROFIELEN;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = a => Math.hypot(a[0], a[1]);
const een = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const rechts = d => [-d[1], d[0]];
function verschuif(pts, o) {
  const n = pts.length, uit = [];
  for (let i = 0; i < n; i++) {
    const dIn = i > 0 ? een(sub(pts[i], pts[i - 1])) : null, dUit = i < n - 1 ? een(sub(pts[i + 1], pts[i])) : null;
    let nr;
    if (dIn && dUit) { const a = rechts(dIn), b = rechts(dUit), m = een([a[0] + b[0], a[1] + b[1]]); const c = m[0] * a[0] + m[1] * a[1]; nr = [m[0] / Math.max(c, 0.3), m[1] / Math.max(c, 0.3)]; }
    else nr = rechts(dIn || dUit);
    uit.push([pts[i][0] + nr[0] * o, pts[i][1] + nr[1] * o]);
  }
  return uit;
}
const lengte = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += len(sub(pts[i], pts[i - 1])); return s; };
// polylijn knippen: [van, tot] in meters langs de lijn
function knip(pts, van, tot) {
  const uit = []; let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = len(sub(b, a));
    const p = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (s + l >= van && !uit.length) uit.push(p(Math.max(0, (van - s) / (l || 1))));
    if (uit.length && s + l < tot) uit.push(b);
    if (s + l >= tot) { uit.push(p(Math.min(1, (tot - s) / (l || 1)))); break; }
    s += l;
  }
  return uit;
}
// dunnen: punten dichter dan 2 m op een rechte overslaan
function dun(pts) {
  const uit = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = uit[uit.length - 1], b = pts[i], c = pts[i + 1];
    const d1 = een(sub(b, a)), d2 = een(sub(c, b));
    if (len(sub(b, a)) < 2 && d1[0] * d2[0] + d1[1] * d2[1] > 0.995) continue;
    uit.push(b);
  }
  uit.push(pts[pts.length - 1]);
  return uit;
}
function bocht(p0, d0, p1, d1) {
  const L = len(sub(p1, p0)), k = Math.max(1, L * 0.45);
  const c0 = [p0[0] + d0[0] * k, p0[1] + d0[1] * k], c1 = [p1[0] - d1[0] * k, p1[1] - d1[1] * k], uit = [];
  const n = Math.max(3, Math.ceil(L / 1.5));
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    uit.push([u * u * u * p0[0] + 3 * u * u * t * c0[0] + 3 * u * t * t * c1[0] + t * t * t * p1[0], u * u * u * p0[1] + 3 * u * u * t * c0[1] + 3 * u * t * t * c1[1] + t * t * t * p1[1]]);
  }
  return uit;
}

export function bouwWegen(bron, PROFIELEN) {
  const K = new Map(bron.knopen.map(k => [k.id, { ...k, armen: [] }]));
  for (const v of bron.vakken) { K.get(v.van).armen.push(v); K.get(v.naar).armen.push(v); }
  const breedte = v => PROFIELEN[v.profiel].banden.reduce((s, b) => s + b.b, 0);
  const stroken = [], parkeer = [];
  const r1 = x => Math.round(x * 10) / 10;
  // terugknippen op een knoop
  const terug = (kid, v) => {
    const k = K.get(kid); if (k.armen.length < 3) return k.soort === 'plein' ? 3 : 0;
    let m = 0; for (const a of k.armen) if (a !== v) m = Math.max(m, breedte(a) / 2);
    return Math.min(13, m + 1);
  };
  for (const v of bron.vakken) {
    const prof = PROFIELEN[v.profiel]; if (!prof) continue;
    const banden = v.spiegel ? prof.banden.slice().reverse() : prof.banden.slice();
    const W = banden.reduce((s, b) => s + b.b, 0);
    let o = -W / 2;
    const L = lengte(v.lijn), t0 = terug(v.van, v), t1 = terug(v.naar, v);
    // korte stompjes naar een eindknoop of plein geven alleen opstoppingen bij het keren: weglaten
    const eind = id => K.get(id).armen.length < 2 || K.get(id).soort === 'plein';
    if (L - t0 - t1 < 3 || ((eind(v.van) || eind(v.naar)) && L - t0 - t1 < 14)) continue;
    const max = prof.brug ? 8.5 : v.profiel.startsWith('station') ? 13 : v.profiel === 'grachtkade-ams' ? 8.3 : 9.7;
    for (const b of banden) {
      const mid = o + b.b / 2; o += b.b;
      if (b.soort === 'parkeer') {
        const lijn = verschuif(v.lijn, mid), Lp = lengte(lijn);
        for (let s = t0 + 4; s < Lp - t1 - 4; s += 5.5) {
          const q = knip(lijn, s, s + 0.5); if (q.length < 2) continue;
          const d = een(sub(q[1], q[0]));
          parkeer.push([r1(q[0][0]), r1(q[0][1]), +Math.atan2(d[0], -d[1]).toFixed(3)]);
        }
        continue;
      }
      if (b.soort !== 'rijbaan' && b.soort !== 'dek') continue;
      if (b.b < 3.2 && !prof.brug) continue;
      const rijen = [];
      if (b.b < 4) rijen.push([mid, 1]);
      else if (b.b < 6) rijen.push([mid + 1.1, 1], [mid - 1.1, -1]);
      else if (banden.filter(x => x.soort === 'rijbaan').length > 1 && b.b > 6) rijen.push([mid + (mid >= 0 ? b.b / 4 : -b.b / 4), mid >= 0 ? 1 : -1]);
      else rijen.push([mid + b.b / 4, 1], [mid - b.b / 4, -1]);
      for (const [off, richting] of rijen) {
        let pts = knip(verschuif(v.lijn, off), t0, L - t1);
        if (pts.length < 2) continue;
        if (richting < 0) pts = pts.reverse();
        stroken.push({ id: stroken.length, soort: 'weg', vak: v.id, van: richting > 0 ? v.van : v.naar, naar: richting > 0 ? v.naar : v.van, pts: dun(pts), max, b: b.b < 4 ? b.b : b.b < 6 ? 2.2 : b.b / 2, volg: [] });
      }
    }
  }
  // bochten op de knopen
  const inKomend = new Map(), uitGaand = new Map();
  for (const s of stroken) {
    if (!inKomend.has(s.naar)) inKomend.set(s.naar, []); inKomend.get(s.naar).push(s);
    if (!uitGaand.has(s.van)) uitGaand.set(s.van, []); uitGaand.get(s.van).push(s);
  }
  const wegen = stroken.slice();
  for (const a of wegen) {
    const kandidaten = (uitGaand.get(a.naar) || []).filter(b => b.vak !== a.vak);
    const lijst = kandidaten.length ? kandidaten : (uitGaand.get(a.naar) || []).filter(b => b !== a);
    for (const b of lijst) {
      const p0 = a.pts[a.pts.length - 1], d0 = een(sub(p0, a.pts[a.pts.length - 2])), p1 = b.pts[0], d1 = een(sub(b.pts[1], p1));
      // geen haarspeld behalve keren
      const pts = bocht(p0, d0, p1, d1);
      const c = { id: stroken.length, soort: 'bocht', knoop: a.naar, van: a.naar, naar: a.naar, pts, max: b.vak === a.vak ? 3 : Math.min(a.max, b.max, 6.5), b: 2.4, volg: [b.id] };
      stroken.push(c); a.volg.push(c.id);
    }
  }
  return {
    v: 1, bron: bron.deel,
    stroken: stroken.map(s => ({ id: s.id, soort: s.soort, vak: s.vak, knoop: s.knoop, max: s.max, b: s.b, volg: s.volg, p: s.pts.flatMap(q => [r1(q[0]), r1(q[1])]) })),
    parkeer,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const bronPad = process.argv[2] || path.join(WORTEL, 'bron', 'stad2', 'kaart', 'ams.json');
  const uit = process.argv[3] || path.join(HIER, 'wegen.json');
  const PROFIELEN = await laadProfielen();
  const w = bouwWegen(JSON.parse(fs.readFileSync(bronPad, 'utf8')), PROFIELEN);
  fs.writeFileSync(uit, JSON.stringify(w));
  const zonder = w.stroken.filter(s => !s.volg.length).length;
  console.log(`wegen.json: ${w.stroken.length} stroken (${w.stroken.filter(s => s.soort === 'weg').length} weg), ${w.parkeer.length} parkeervakken, ${zonder} doodlopend, ${fs.statSync(uit).size} bytes`);
}
