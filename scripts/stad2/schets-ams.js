#!/usr/bin/env node
'use strict';
// Schets van het proefgebied van E2: De Gordel en het Lichtkwartier (05 §1.2-1.3, FEITEN §7.1). Schrijft de kaartbron
// bron/stad2/kaart/ams.json (formaat 04 §3.2). De bron is het bestand dat telt; dit script is alleen hoe de eerste versie
// is uitgezet, zodat de ringen precies rond lopen. Wie de kaart met de hand bijwerkt, werkt in ams.json.
//   node scripts/stad2/schets-ams.js
// Opzet: vier halve grachtenringen rond Centraal (600, 208): Binnensingel r 120 (water 20), Regentengracht r 195 (24),
// Koningsgracht r 270 (28), Gravengracht r 345 (24). Langs elk water twee kades (grachtkade-ams, 9 m gevel tot water).
// Spaken om de 30° met bruggen, tussenstraten op 45/75/105/135° (zonder brug). Binnen de Binnensingel het Lichtkwartier:
// de Stationsrak (27 m) naar het Damplein, twee stegen van 3 m en twee straatjes. Langs het Y de Stationskade.
// Buitenom een ringstraat op r 440. Het gebied dat E2 echt bouwt: chunks 3-6 × 1-4 (x 384-896, z 128-640); de rest van de
// schets wordt alleen silhouet (v).
const fs = require('node:fs');
const path = require('node:path');

const C = [600, 208];
const RINGEN = [
  { naam: 'Binnensingel', r: 120, w: 20 },
  { naam: 'Regentengracht', r: 195, w: 24 },
  { naam: 'Koningsgracht', r: 270, w: 28 },
  { naam: 'Gravengracht', r: 345, w: 24 },
];
const KADE = 9.0, STRAAT = 7.5, KADE_Z = 214, KADE_ZUID = 221, Y_NOORD = 207;
const BUITEN = 440;                         // ringstraat buitenom (straat-ams)
const SPAAK = [30, 60, 90, 120, 150];       // met bruggen
const TUSSEN = { 1: [45, 75, 105, 135], 2: [45, 75, 105, 135], 3: [42, 54, 66, 78, 102, 114, 126, 138] };   // per band (na ring i)
const D = Math.PI / 180;
const rond = v => Math.round(v * 1000) / 1000;
const pt = (r, t) => [rond(C[0] + r * Math.cos(t)), rond(C[1] + r * Math.sin(t))];

const kaart = { deel: 'ams', versie: 1, gebied: { cx: [3, 6], cz: [1, 4] }, knopen: [], vakken: [], pleinen: [], water: [], blokken: [], plekken: [], props: [], zones: [], kernen: [], bakens: [] };
let nk = 0, nv = 0, nb = 0;
const knoop = (p, soort = 'gelijk', extra = {}) => { const k = { id: 'k' + (nk++), p: [rond(p[0]), rond(p[1])], soort, ...extra }; kaart.knopen.push(k); return k; };
const vak = (van, naar, lijn, profiel, extra = {}) => { const v = { id: 'v' + (nv++), van: van.id, naar: naar.id, lijn, profiel, ...extra }; kaart.vakken.push(v); return v; };
const zaadVan = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

// boog van hoek t0 naar t1 (rad) op straal r, met punten om de ±4 m en altijd op de gevraagde hoeken
function boog(r, t0, t1, extra = []) {
  const stap = Math.min(2 * D, 4 / r), n = Math.max(1, Math.ceil(Math.abs(t1 - t0) / stap));
  const hoeken = [];
  for (let i = 0; i <= n; i++) hoeken.push(t0 + (t1 - t0) * i / n);
  for (const e of extra) if ((e - t0) * (e - t1) < 0) hoeken.push(e);
  hoeken.sort((a, b) => (t1 > t0 ? a - b : b - a));
  const uit = []; for (const h of hoeken) { const p = pt(r, h); if (!uit.length || Math.hypot(p[0] - uit[uit.length - 1][0], p[1] - uit[uit.length - 1][1]) > 0.05) uit.push(p); }
  return uit;
}
const hoekZ = (r, z) => Math.asin((z - C[1]) / r);   // hoek waar de cirkel r de lijn z raakt (oostkant)

// ---- Stationskade langs het Y (west → oost), knopen waar kades en de rak aankomen ----
const kadeKnopen = [];   // {x, k}
function kadeKnoop(x) { let e = kadeKnopen.find(q => Math.abs(q.x - x) < 0.01); if (!e) { e = { x, k: knoop([x, KADE_Z], 'voorrang') }; kadeKnopen.push(e); } return e.k; }
const skW = kadeKnoop(140), skO = kadeKnoop(1060); skW.soort = 'eind'; skO.soort = 'eind';

// ---- ringen en hun kades ----
const ringKade = [];     // per ring: { binnen: {r, knopen: Map(hoek→knoop)}, buiten: {...} }
for (const [i, ring] of RINGEN.entries()) {
  const rb = ring.r - ring.w / 2 - KADE / 2, ro = ring.r + ring.w / 2 + KADE / 2;
  ringKade.push({ ring, binnen: { r: rb, spiegel: true, k: new Map() }, buiten: { r: ro, spiegel: false, k: new Map() } });
  // water: band rond de ring (0,5 m onder de kades door), van de Stationskade tot de Stationskade
  const r0 = ring.r - ring.w / 2 - 0.5, r1 = ring.r + ring.w / 2 + 0.5;
  const a0 = hoekZ(r1, KADE_ZUID - 0.5), a1 = Math.PI - a0, b0 = hoekZ(r0, KADE_ZUID - 0.5), b1 = Math.PI - b0;
  kaart.water.push({ id: 'w-' + ring.naam.toLowerCase(), naam: ring.naam, soort: 'gracht', net: 'noord', omtrek: [...boog(r1, a0, a1), ...boog(r0, b1, b0)] });
}
kaart.water.push({ id: 'w-y', naam: 'het Y', soort: 'rivier', net: 'noord', omtrek: [[180, 96], [1010, 96], [1010, Y_NOORD + 0.5], [180, Y_NOORD + 0.5]] });

// alle hoeken waar iets op een kade aansluit, per kade
const aansluit = new Map();   // sleutel `${i}-${kant}` → Set van hoeken (graden)
const zet = (i, kant, h) => { const s = `${i}-${kant}`; if (!aansluit.has(s)) aansluit.set(s, new Set()); aansluit.get(s).add(h); };
for (let i = 0; i < RINGEN.length; i++) for (const h of SPAAK) {
  if (i === 0 && h !== 90) { zet(0, 'buiten', h); continue; }
  zet(i, 'binnen', h); zet(i, 'buiten', h);
}
for (const [band, hs] of Object.entries(TUSSEN)) for (const h of hs) { zet(+band - 1, 'buiten', h); if (+band < RINGEN.length) zet(+band, 'binnen', h); }
// Lichtkwartier: stegen (z 240) en straatjes (z 285) op de binnenkade van de Binnensingel
const LK = { steegZ: 240, straatZ: 285, rak: 600, rakB: 27, plein: [560, 262, 640, 300] };
const lkHoek = z => hoekZ(ringKade[0].binnen.r, z) / D;
// de straatjes lopen vanaf de plein-rand (x 560 / 640, z 285) recht van Centraal af (radiaal), zodat ze haaks op de kade staan
const straatHoek = s => Math.atan2(LK.straatZ - C[1], (s < 0 ? LK.plein[0] : LK.plein[2]) - C[0]) / D;
zet(0, 'binnen', lkHoek(LK.steegZ)); zet(0, 'binnen', 180 - lkHoek(LK.steegZ));
for (const s of [-1, 1]) zet(0, 'binnen', straatHoek(s));

// kadeketens: per kade knopen op de aansluithoeken en de twee einden op de Stationskade
for (const [i, rk] of ringKade.entries()) for (const kant of ['binnen', 'buiten']) {
  const kd = rk[kant], r = kd.r;
  const t0 = hoekZ(r, KADE_Z), t1 = Math.PI - t0;
  const hoeken = [...(aansluit.get(`${i}-${kant}`) || [])].map(h => h * D).sort((a, b) => a - b);
  const kn0 = kadeKnoop(rond(C[0] + r * Math.cos(t0))), kn1 = kadeKnoop(rond(C[0] + r * Math.cos(t1)));
  const lijst = [[t0, kn0], ...hoeken.map(h => [h, knoop(pt(r, h), 'voorrang')]), [t1, kn1]];
  for (const [h, k] of lijst) kd.k.set(Math.round(h / D * 1000) / 1000, k);
  let vorige = null;
  for (let j = 0; j < lijst.length - 1; j++) {
    const [ha, ka] = lijst[j], [hb, kb] = lijst[j + 1];
    const l = boog(r, ha, hb); l[0] = ka.p; l[l.length - 1] = kb.p;
    const v = vak(ka, kb, l, 'grachtkade-ams', { spiegel: kd.spiegel, naam: RINGEN[i].naam, klasse: 2 });
    if (vorige) ka.door = [vorige.id, v.id];
    vorige = v;
  }
}
const kn = (i, kant, h) => ringKade[i][kant].k.get(Math.round(h * 1000) / 1000);

// Stationskade: vakken tussen opeenvolgende knopen, doorgaand op elke tussenknoop
{
  const rak = kadeKnoop(LK.rak);
  kadeKnopen.sort((a, b) => a.x - b.x);
  let vorige = null;
  for (let j = 0; j < kadeKnopen.length - 1; j++) {
    const a = kadeKnopen[j].k, b = kadeKnopen[j + 1].k;
    const v = vak(a, b, [a.p, b.p], 'stationskade', { spiegel: true, naam: 'Stationskade', klasse: 1 });
    if (vorige) a.door = [vorige.id, v.id];
    vorige = v;
  }
  void rak;
}

// ---- spaken: straten tussen de ringen, bruggen over het water ----
for (const h of SPAAK) {
  const t = h * D;
  for (let i = 0; i < RINGEN.length; i++) {
    if (i === 0 && h !== 90) continue;
    const a = kn(i, 'binnen', h), b = kn(i, 'buiten', h);
    vak(a, b, [a.p, b.p], 'brug-ams', { naam: 'brug ' + RINGEN[i].naam, klasse: 3 });
  }
  for (let i = 0; i < RINGEN.length - 1; i++) { const a = kn(i, 'buiten', h), b = kn(i + 1, 'binnen', h); vak(a, b, [a.p, b.p], 'straat-ams', { klasse: 3 }); }
  void t;
}
for (const [band, hs] of Object.entries(TUSSEN)) for (const h of hs) {
  const i = +band - 1; if (i + 1 >= RINGEN.length) continue;
  const a = kn(i, 'buiten', h), b = kn(i + 1, 'binnen', h); vak(a, b, [a.p, b.p], 'straat-ams', { klasse: 4 });
}
// buiten de Gravengracht: spaken en tussenstraten naar de ringstraat op r 440
{
  const i = RINGEN.length - 1, hs = [...SPAAK, ...(TUSSEN[RINGEN.length] || [])].sort((a, b) => a - b);
  const t0 = hoekZ(BUITEN, KADE_Z), t1 = Math.PI - t0;
  const k0 = kadeKnoop(rond(C[0] + BUITEN * Math.cos(t0))), k1 = kadeKnoop(rond(C[0] + BUITEN * Math.cos(t1)));
  const ring = [[t0, k0], ...hs.map(h => [h * D, knoop(pt(BUITEN, h * D), 'voorrang')]), [t1, k1]];
  let vorige = null;
  for (let j = 0; j < ring.length - 1; j++) {
    const [ha, ka] = ring[j], [hb, kb] = ring[j + 1];
    const l = boog(BUITEN, ha, hb); l[0] = ka.p; l[l.length - 1] = kb.p;
    const v = vak(ka, kb, l, 'straat-ams', { naam: 'Buitensingel', klasse: 2 });
    if (vorige) ka.door = [vorige.id, v.id];
    vorige = v;
  }
  for (const [h, k] of ring.slice(1, -1)) { const a = kn(i, 'buiten', Math.round(h / D * 1000) / 1000); vak(a, k, [a.p, k.p], 'straat-ams', { klasse: 4 }); }
  // de Stationskade opnieuw ketenen (er kwamen twee knopen bij)
  kaart.vakken = kaart.vakken.filter(v => v.profiel !== 'stationskade');
  kadeKnopen.sort((a, b) => a.x - b.x);
  let vk = null;
  for (let j = 0; j < kadeKnopen.length - 1; j++) {
    const a = kadeKnopen[j].k, b = kadeKnopen[j + 1].k;
    const v = vak(a, b, [a.p, b.p], 'stationskade', { spiegel: true, naam: 'Stationskade', klasse: 1 });
    if (vk) a.door = [vk.id, v.id]; else delete a.door;
    vk = v;
  }
  delete kadeKnopen[kadeKnopen.length - 1].k.door;
}

// ---- Lichtkwartier ----
{
  const [px0, pz0, px1, pz1] = LK.plein;
  kaart.pleinen.push({ id: 'p-damplein', naam: 'Damplein', omtrek: [[px0, pz0], [px1, pz0], [px1, pz1], [px0, pz1]] });
  const rakN = kadeKnopen.find(q => q.x === LK.rak).k;
  const rakM = knoop([LK.rak, LK.steegZ], 'gelijk');
  const rakS = knoop([LK.rak, pz0], 'plein', { plein: 'p-damplein' });
  const v1 = vak(rakN, rakM, [rakN.p, rakM.p], 'stationsrak', { naam: 'Stationsrak', klasse: 1 });
  const v2 = vak(rakM, rakS, [rakM.p, rakS.p], 'stationsrak', { naam: 'Stationsrak', klasse: 1 });
  rakM.door = [v1.id, v2.id];
  for (const s of [-1, 1]) {
    const hk = s < 0 ? 180 - lkHoek(LK.steegZ) : lkHoek(LK.steegZ);
    const k = kn(0, 'binnen', hk); vak(rakM, k, [rakM.p, k.p], 'steeg', { naam: s < 0 ? 'Kalfssteeg' : 'Molensteeg', klasse: 5 });
    const hk2 = straatHoek(s);
    const pk = knoop([s < 0 ? px0 : px1, LK.straatZ], 'plein', { plein: 'p-damplein' });
    const k2 = kn(0, 'binnen', hk2); vak(pk, k2, [pk.p, k2.p], 'straat-ams', { naam: s < 0 ? 'Westerdam' : 'Oosterdam', klasse: 4 });
  }
  const pz = knoop([LK.rak, pz1], 'plein', { plein: 'p-damplein' });
  const k90 = kn(0, 'binnen', 90); vak(pz, k90, [pz.p, k90.p], 'straat-ams', { naam: 'Poortstraat', klasse: 3 });
}

// ---- blokken ----
// sector tussen straal r0 en r1 en twee wegen (hoek ha met halve breedte ba, hb met bb); null = begrensd door z = KADE_ZUID
function sector(r0, r1, ha, ba, hb, bb) {
  const grens = (r, h, b, kant) => {
    if (h === null) return kant < 0 ? hoekZ(r, KADE_ZUID) : Math.PI - hoekZ(r, KADE_ZUID);
    return h * D + kant * Math.asin(b / r) * -1;
  };
  const a0 = grens(r0, ha, ba, -1), a1 = grens(r1, ha, ba, -1), b0 = grens(r0, hb, bb, 1), b1 = grens(r1, hb, bb, 1);
  return [...boog(r0, a0, b0), ...boog(r1, b1, a1)];
}
const blok = (omtrek, naam, extra = {}) => { const id = 'b-' + String(nb++).padStart(4, '0'); kaart.blokken.push({ id, omtrek, stijl: 'ams-gracht', zaad: zaadVan(id), naam, ...extra }); };
for (let i = 0; i < RINGEN.length; i++) {
  const r0 = ringKade[i].buiten.r + KADE / 2, r1 = i + 1 < RINGEN.length ? ringKade[i + 1].binnen.r - KADE / 2 : BUITEN - STRAAT / 2;
  const grenzen = [null, ...[...SPAAK, ...(TUSSEN[i + 1] || [])].sort((a, b) => a - b), null];
  for (let j = 0; j < grenzen.length - 1; j++) blok(sector(r0, r1, grenzen[j], STRAAT / 2, grenzen[j + 1], STRAAT / 2), `band ${i + 1}`);
}
// Lichtkwartier: zes blokken binnen de Binnensingel (gevellijn r 101), om de rak, de stegen, de straatjes en het plein
{
  const R = ringKade[0].binnen.r - KADE / 2, rw = LK.rakB / 2, sb = 1.5, st = STRAAT / 2, [px0, pz0, px1, pz1] = LK.plein;
  const hz = z => Math.asin((z - C[1]) / R);
  for (const s of [-1, 1]) {
    const X = dx => rond(C[0] + s * dx), pr = Math.abs((s < 0 ? px0 : px1) - C[0]), hP = Math.acos(st / R);
    // randen van het straatje: snijpunt met de plein-rand en hoek op de gevellijn; 'noord' = de rand met de kleinste z
    const ss = straatHoek(s) * D, u = [Math.cos(ss), Math.sin(ss)], nn = [-Math.sin(ss), Math.cos(ss)], Xp = s < 0 ? px0 : px1;
    const randen = [1, -1].map(k => { const o = [C[0] + nn[0] * st * k, C[1] + nn[1] * st * k], t = (Xp - o[0]) / u[0]; return { p: [Xp, rond(o[1] + t * u[1])], hoek: ss + Math.asin(k * st / R) }; }).sort((a, b) => a.p[1] - b.p[1]);
    const [nr, zr] = randen;
    // noord: Stationskade tot de steeg
    blok(s < 0 ? [[X(rw), KADE_ZUID], ...boog(R, Math.PI - hz(KADE_ZUID), Math.PI - hz(LK.steegZ - sb)), [X(rw), LK.steegZ - sb]]
      : [[X(rw), KADE_ZUID], [X(rw), LK.steegZ - sb], ...boog(R, hz(LK.steegZ - sb), hz(KADE_ZUID))], 'Lichtkwartier noord');
    // midden: steeg tot het straatje, met de hoek van het plein
    blok(s < 0 ? [[X(rw), LK.steegZ + sb], [X(rw), pz0], [X(pr), pz0], nr.p, ...boog(R, nr.hoek, Math.PI - hz(LK.steegZ + sb))]
      : [[X(rw), LK.steegZ + sb], ...boog(R, hz(LK.steegZ + sb), nr.hoek), nr.p, [X(pr), pz0], [X(rw), pz0]], 'Lichtkwartier midden');
    // zuid: straatje en plein tot de Binnensingel, langs de Poortstraat
    blok(s < 0 ? [zr.p, [X(pr), pz1], [X(st), pz1], ...boog(R, Math.PI - hP, zr.hoek)]
      : [zr.p, ...boog(R, zr.hoek, hP), [X(st), pz1], [X(pr), pz1]], 'Lichtkwartier zuid');
  }
}

// startplek: op de stoep van de binnenkade van de Regentengracht, bij de brug op 90°
{
  const r = ringKade[1].binnen.r - KADE / 2 + 1.0, t = 96 * D;
  kaart.start = { x: rond(C[0] + r * Math.cos(t)), z: rond(C[1] + r * Math.sin(t)), ry: rond(t + Math.PI) };
}
kaart.plekken.push({ id: 'damplein', naam: 'Damplein', p: [600, 281] });

const uit = path.join(__dirname, '..', '..', 'bron', 'stad2', 'kaart', 'ams.json');
fs.mkdirSync(path.dirname(uit), { recursive: true });
fs.writeFileSync(uit, JSON.stringify(kaart, null, 0).replace(/\},\{/g, '},\n{') + '\n');
console.log(`ams.json: ${kaart.knopen.length} knopen, ${kaart.vakken.length} vakken, ${kaart.blokken.length} blokken, ${kaart.water.length} water, ${kaart.pleinen.length} plein`);
