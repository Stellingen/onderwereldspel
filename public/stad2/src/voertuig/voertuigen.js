// E4 · Rijden in de stad: de aanhaakplek voor start.js (één regel, na de mensen):
//   S2-intern: await (await import('./voertuig/voertuigen.js')).maakVoertuigen({ scene, mat, U, licht, sp, cam, systemen, meten,
//              stand, vloer, bots, invoer, laag, R, bus, Q, aanraak, hoogteOp })
// Wat dit doet:
// - Tekenen: alle voertuigen in twee BatchedMeshes (glas: lak met glans en ruiten, kleur per instance; opaak: lampen, banden,
//   interieur, bestuurders), plus blobschaduw (één InstancedMesh) en 's avonds koplampvlekken op de weg (één InstancedMesh,
//   additief). Samen 4 calls, geen schaduwpas. LOD0 < 25 m, LOD1 < 90 m, LOD2 < 220 m (× LOD-factor van de stand); je eigen
//   wagen altijd LOD0. Remlicht, knipperlicht en koplampen (aMasker) via de kleur per instance.
// - Rijden (rijden.js), botsen (botsen.js), verkeer (verkeer.js) en geparkeerde wagens langs de gracht (wegen.json).
// - Instappen (F of de knop): 0,8 s (fiets en scooter 0,35 s), uitstappen 0,6 s; boven 30 km/u spring je eruit.
// - Camera: tijdens het rijden zet dit systeem de standen bij (04 §8.1 "in de auto"): boven 30 m en verder vooruit, derde
//   6,5 m achter de wagen met yaw die na 1 s terugloopt, eerste vanuit de bestuurdersstoel (stuur en dashboard in beeld).
//   Het gebruikt daarvoor de toestand van de camera (cam.st) en PROFIEL; zie het overleg (een API in camera.js is beter).
//   S2.voertuigen: { maak(soort, kleur, x, z, ry), in(v), uit(), eigen, verkeer, info() }
import * as THREE from '../../vendor/three.module.min.js';
import { PROFIEL } from '../camera/profielen.js';
import { BIT } from '../wereld/vloer.js';
import { bouwModellen, BERIJDERS } from './modellen.js';
import { SOORTEN, LAK, FIETS_LAK, kies, kiesGewicht, AUTO_GEWICHT } from './soorten.js';
import { PARAM, nieuweRit, stapRit, leesInvoer, hoek } from './rijden.js';
import { botsWereld, waterVoor, botsWagens, sat } from './botsen.js';
import { maakVerkeer, bereidWegen } from './verkeer.js';

export const AANTALLEN = { laag: { autos: 12, fietsers: 15, geparkeerd: 24 }, midden: { autos: 22, fietsers: 30, geparkeerd: 40 }, hoog: { autos: 35, fietsers: 45, geparkeerd: 48 }, ultra: { autos: 45, fietsers: 70, geparkeerd: 60 } };
const LOS = 6;
const D = Math.PI / 180;
const hash = (i, k) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 1, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
const TEKST = { in: 'Instappen', op: 'Opstappen', uit: 'Uitstappen', af: 'Afstappen', rem: 'Rem', handrem: 'Handrem', plons: 'Plons. Je staat weer op de kade.' };

export async function maakVoertuigen({ scene, mat, U, licht, sp, cam, systemen, meten, stand, vloer, bots, invoer, laag, R, bus, Q, aanraak }) {
  const t0 = performance.now();
  const n = { ...(AANTALLEN[stand.naam] || AANTALLEN.midden) };
  if (Q?.has('verkeer')) { const k = Math.max(0, +Q.get('verkeer') || 0); n.autos = Math.round(n.autos * k); n.fietsers = Math.round(n.fietsers * k); }
  if (Q?.has('geparkeerd')) n.geparkeerd = Math.max(0, +Q.get('geparkeerd') || 0);
  let wegen = null;
  try { wegen = await (await fetch(new URL('./wegen.json', import.meta.url), { cache: 'no-cache' })).json(); } catch (e) { console.warn('wegen.json niet geladen', e && e.message); }
  const W = wegen ? bereidWegen(wegen) : null;
  const M = bouwModellen();

  // ---------------------------------------------------------------- batches
  const glasGeo = [], opaakGeo = [];
  const id = { glas: new Map(), opaak: new Map() };
  const voeg = (lijst, map, sleutel, gb) => { if (!gb || map.has(sleutel)) return; map.set(sleutel, lijst.length); lijst.push(gb.bouw()); };
  for (const [naam, s] of Object.entries(M.soorten)) {
    s.lak.forEach((g, l) => voeg(glasGeo, id.glas, naam + ':lak' + l, g));
    voeg(glasGeo, id.glas, naam + ':ruit', s.ruit);
    s.vast.forEach((g, l) => voeg(opaakGeo, id.opaak, naam + ':vast' + l, g));
    for (const k of ['rem', 'knipL', 'knipR', 'wiel', 'stuur']) voeg(opaakGeo, id.opaak, naam + ':' + k, s[k]);
  }
  for (let v = 0; v < BERIJDERS; v++) { voeg(opaakGeo, id.opaak, 'bestuurder' + v, M.bestuurder[v]); voeg(opaakGeo, id.opaak, 'fietser' + v, M.fietser[v]); voeg(opaakGeo, id.opaak, 'scooteraar' + v, M.scooteraar[v]); }
  // plons: een kroon van spatwater (8 schuine plaatjes)
  { const b = new THREE.BufferGeometry(), P = [], N = [], C = [], I = [];
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = P.length / 3;
      P.push(c * 0.8, 0, s * 0.8, c * 1.3, 1.6, s * 1.3, c * 0.8 - s * 0.45, 0, s * 0.8 + c * 0.45, c * 1.3 - s * 0.35, 1.3, s * 1.3 + c * 0.35);
      for (let j = 0; j < 4; j++) { N.push(c, 0.4, s); C.push(0.86, 0.93, 0.97); }
      I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k, k + 2, k + 1, k + 2, k + 3, k + 1); }
    b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
    b.setAttribute('aLaag', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3), 1)); b.setAttribute('aMasker', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3).fill(0.15), 1));
    b.setIndex(I); id.opaak.set('spat', opaakGeo.length); opaakGeo.push(b); }

  const slotsN = n.autos + n.fietsers + n.geparkeerd + LOS;
  const maakBatch = (geos, materiaal, maxInst, naam) => {
    let v = 0, i = 0; for (const g of geos) { v += g.attributes.position.count; i += g.index.count; }
    const b = new THREE.BatchedMesh(maxInst, v, i, materiaal);
    const ids = geos.map(g => b.addGeometry(g));
    b.name = 'voertuigen-' + naam; b.frustumCulled = false; b.perObjectFrustumCulled = true; b.sortObjects = false;
    b.castShadow = false; b.receiveShadow = true; b.matrixAutoUpdate = false;
    meten?.gpu('voertuigen:' + naam, v * 52 + i * 4 + maxInst * 80);
    for (const g of geos) g.dispose();
    return { b, ids };
  };
  const G = maakBatch(glasGeo, mat.glas, slotsN * 2 + 4, 'glas');
  const O = maakBatch(opaakGeo, mat.opaak, slotsN * 11 + 4, 'opaak');
  const gid = (k) => G.ids[id.glas.get(k)], oid = (k) => O.ids[id.opaak.get(k)];
  const groep = new THREE.Group(); groep.name = 'voertuigen';
  groep.add(G.b, O.b);
  // blobschaduw en koplampvlekken
  const blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat.blob, slotsN);
  blob.frustumCulled = false; blob.renderOrder = 2; blob.count = 0; blob.matrixAutoUpdate = false; groep.add(blob);
  const bundel = new THREE.InstancedMesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), mat.poel, 48);
  bundel.frustumCulled = false; bundel.renderOrder = 1; bundel.count = 0; bundel.matrixAutoUpdate = false; groep.add(bundel);
  scene.add(groep);

  const WIT = new THREE.Color(1, 1, 1), _c = new THREE.Color();
  const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  const VERBORGEN = new THREE.Matrix4().makeScale(0, 0, 0);

  // ---------------------------------------------------------------- slots: elk voertuig heeft een vaste set instances
  const slots = [];
  function nieuwSlot() {
    const s = { soort: null, lakI: G.b.addInstance(gid('hatchback:lak0')), ruitI: G.b.addInstance(gid('hatchback:ruit')),
      vastI: O.b.addInstance(oid('hatchback:vast0')), remI: O.b.addInstance(oid('hatchback:rem')), knipLI: O.b.addInstance(oid('hatchback:knipL')),
      knipRI: O.b.addInstance(oid('hatchback:knipR')), wielI: [0, 1, 2, 3].map(() => O.b.addInstance(oid('hatchback:wiel'))), stuurI: O.b.addInstance(oid('hatchback:stuur')),
      berI: O.b.addInstance(oid('bestuurder0')), lod: -1, zichtbaar: false, kleur: new THREE.Color(), berijder: -1, remAan: null, knipAan: null, lichtAan: null, vuil: true,
      pose: { x: 0, y: 0, z: 0, ry: 0, kap: 0, hel: 0, spin: 0, stuur: 0 } };
    for (const i of [s.lakI, s.ruitI]) { G.b.setVisibleAt(i, false); G.b.setColorAt(i, WIT); }
    for (const i of [s.vastI, s.remI, s.knipLI, s.knipRI, ...s.wielI, s.stuurI, s.berI]) { O.b.setVisibleAt(i, false); O.b.setColorAt(i, WIT); }
    slots.push(s); return s;
  }
  function zetSoort(s, soort, kleur, berijder) {
    const m = M.soorten[soort], auto = m.p.klasse === 'auto';
    s.soort = soort; s.m = m; s.p = PARAM[soort]; s.auto = auto; s.lod = -1; s.vuil = true; s.remAan = s.knipAan = s.lichtAan = null;
    s.kleur.set(kleur); G.b.setColorAt(s.lakI, s.kleur);
    s.berijder = berijder;
    if (berijder >= 0) O.b.setGeometryIdAt(s.berI, oid((auto ? 'bestuurder' : soort === 'scooter' ? 'scooteraar' : 'fietser') + (berijder % BERIJDERS)));
    O.b.setGeometryIdAt(s.vastI, oid(soort + ':vast0'));
    if (auto) { G.b.setGeometryIdAt(s.ruitI, gid(soort + ':ruit')); O.b.setGeometryIdAt(s.remI, oid(soort + ':rem')); O.b.setGeometryIdAt(s.knipLI, oid(soort + ':knipL')); O.b.setGeometryIdAt(s.knipRI, oid(soort + ':knipR')); O.b.setGeometryIdAt(s.stuurI, oid(soort + ':stuur')); }
    for (const w of s.wielI) O.b.setGeometryIdAt(w, oid(soort + ':wiel'));
  }
  function verberg(s) {
    if (!s.zichtbaar) return; s.zichtbaar = false; s.lod = -1;
    for (const i of [s.lakI, s.ruitI]) G.b.setVisibleAt(i, false);
    for (const i of [s.vastI, s.remI, s.knipLI, s.knipRI, ...s.wielI, s.stuurI, s.berI]) O.b.setVisibleAt(i, false);
  }
  function zetLod(s, lod) {
    if (s.lod === lod && s.zichtbaar) return;
    s.zichtbaar = true; s.lod = lod; s.vuil = true;
    const m = s.m, auto = s.auto;
    G.b.setGeometryIdAt(s.lakI, gid(s.soort + ':lak' + lod)); G.b.setVisibleAt(s.lakI, true);
    G.b.setVisibleAt(s.ruitI, auto && lod === 0);
    O.b.setVisibleAt(s.vastI, lod < 2); if (lod < 2) O.b.setGeometryIdAt(s.vastI, oid(s.soort + ':vast' + lod));
    for (const i of [s.remI, s.knipLI, s.knipRI]) O.b.setVisibleAt(i, auto && lod < 2);
    s.wielI.forEach((w, k) => O.b.setVisibleAt(w, lod === 0 && k < m.wielen.length));
    O.b.setVisibleAt(s.stuurI, auto && lod === 0);
    O.b.setVisibleAt(s.berI, s.berijder >= 0 && (auto ? lod === 0 : lod < 2) && !s.zonderBerijder);
  }
  // matrices van een slot uit zijn pose
  function plaatsSlot(s) {
    const p = s.pose, m = s.m;
    _e.set(-p.kap, -p.ry, -p.hel); _q.setFromEuler(_e); _v.set(p.x, p.y, p.z);
    _w.compose(_v, _q, _s);
    G.b.setMatrixAt(s.lakI, _w);
    if (s.auto && s.lod === 0) G.b.setMatrixAt(s.ruitI, _w);
    if (s.lod < 2) { O.b.setMatrixAt(s.vastI, _w); if (s.auto) { O.b.setMatrixAt(s.remI, _w); O.b.setMatrixAt(s.knipLI, _w); O.b.setMatrixAt(s.knipRI, _w); } }
    if (s.berijder >= 0 && !s.zonderBerijder) {
      if (s.auto) { _m.makeTranslation(m.stoel[0], m.stoel[1], m.stoel[2]); O.b.setMatrixAt(s.berI, _m.premultiply(_w)); }
      else O.b.setMatrixAt(s.berI, _w);
    }
    if (s.lod === 0) {
      m.wielen.forEach((w, k) => {
        _e.set(p.spin, w[3] ? -p.stuur : 0, 0, 'YXZ');
        if (w[0] < 0 || (!s.auto)) { if (s.auto) _e.y += Math.PI; }
        _q.setFromEuler(_e); _v.set(w[0], w[1], w[2]); _m.compose(_v, _q, _s);
        if (s.auto && w[0] < 0) { /* linkerwiel: buitenkant naar −x, draairichting gespiegeld */ _e.set(-p.spin, -p.stuur * w[3] + Math.PI, 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_v, _q, _s); }
        O.b.setMatrixAt(s.wielI[k], _m.premultiply(_w));
      });
      if (s.auto) {
        const st = m.stuurPos; _e.set(0.42, 0, -p.stuur * 3.2, 'YXZ'); _e.order = 'YXZ'; _q.setFromEuler(_e); _v.set(st[0], st[1], st[2]); _m.compose(_v, _q, _s);
        O.b.setMatrixAt(s.stuurI, _m.premultiply(_w));
      }
    }
    _e.order = 'YXZ';
  }
  const REM_UIT = new THREE.Color(0.32, 0.32, 0.32), REM_AAN = new THREE.Color(3.2, 3.2, 3.2), KNIP_UIT = new THREE.Color(0.22, 0.22, 0.22), KNIP_AAN = new THREE.Color(3, 3, 3);
  function lampen(s, rem, knip, nu) {
    if (!s.auto) return;
    if (rem !== s.remAan) { s.remAan = rem; O.b.setColorAt(s.remI, rem ? REM_AAN : REM_UIT); }
    const aan = knip !== 0 && (nu % 0.7) < 0.38 ? knip : 0;
    if (aan !== s.knipAan) { s.knipAan = aan; O.b.setColorAt(s.knipLI, aan < 0 || s.alarm ? KNIP_AAN : KNIP_UIT); O.b.setColorAt(s.knipRI, aan > 0 || s.alarm ? KNIP_AAN : KNIP_UIT); }
  }

  // ---------------------------------------------------------------- verkeer
  const focus = { x: sp.nu.x, z: sp.nu.z };
  const frustum = new THREE.Frustum(), _pm = new THREE.Matrix4(), _bol = new THREE.Sphere(new THREE.Vector3(), 3);
  const zichtbaar = (x, z) => { _bol.center.set(x, 1, z); return frustum.intersectsSphere(_bol); };
  const hind = [];
  const verkeer = W ? maakVerkeer({ wegen: W, autos: n.autos, fietsers: n.fietsers, zaad: 1 + Math.floor(sp.nu.x * 7 + sp.nu.z),
    hoogte: (x, z, y) => { const h = vloer ? vloer.hoogte(x, z, y || 0.1, 0.6) : null; return h === null ? (y || 0) : h; },
    zichtbaar, focus: () => focus, hindernissen: () => hind }) : null;
  const agentSlot = new Map();
  if (verkeer) for (const a of verkeer.agenten) { const s = nieuwSlot(); zetSoort(s, a.soort, '#888', a.variant); agentSlot.set(a, s); s.agent = a; s.actief = false; }

  // ---------------------------------------------------------------- geparkeerd (langs de gracht) en los (achtergelaten)
  const plekken = wegen ? wegen.parkeer : [];
  const genomen = new Set();
  const parkSlots = []; for (let i = 0; i < n.geparkeerd; i++) { const s = nieuwSlot(); s.plek = -1; parkSlots.push(s); }
  const losSlots = []; for (let i = 0; i < LOS; i++) { const s = nieuwSlot(); s.vrij = true; losSlots.push(s); }
  const bezetPlek = new Map();   // plek → slot
  const plekInhoud = i => {
    if (genomen.has(i)) return null;
    const h = hash(i, 1);
    if (h < 0.68) return { soort: kiesGewicht(AUTO_GEWICHT, hash(i, 2)), kleur: kies(LAK, hash(i, 3)) };
    if (h > 0.86) return { soort: hash(i, 4) < 0.3 ? 'scooter' : 'fiets', kleur: kies(FIETS_LAK, hash(i, 5)) };
    return null;
  };
  // gegarandeerd: vlak bij de start een auto en een fiets om mee te nemen
  if (plekken.length) {
    const st = sp.nu; let best = -1, bestD = 1e9, besteLeeg = -1, bestLD = 1e9;
    plekken.forEach((q, i) => { const d = Math.hypot(q[0] - st.x, q[1] - st.z); const inh = plekInhoud(i); if (inh && inh.soort !== 'fiets' && inh.soort !== 'scooter' && d < bestD) { bestD = d; best = i; } if (!inh && d < bestLD && d > 6) { bestLD = d; besteLeeg = i; } });
    plekInhoud.extra = new Map(); if (besteLeeg >= 0) plekInhoud.extra.set(besteLeeg, { soort: 'fiets', kleur: '#2d4d3a' });
    void best;
  }
  const inhoud = i => plekInhoud.extra?.get(i) || plekInhoud(i);
  function plaatsGeparkeerd(s, i, inh) {
    const q = plekken[i], fiets = SOORTEN[inh.soort].klasse === 'twee';
    zetSoort(s, inh.soort, inh.kleur, -1); s.plek = i; s.zonderBerijder = true;
    const ry = q[2] + (fiets ? 1.25 : 0);
    const y = vloer ? (vloer.hoogte(q[0], q[1], 0.1, 0.6) ?? 0) : 0;
    Object.assign(s.pose, { x: q[0], y, z: q[1], ry, kap: 0, hel: fiets ? 0.12 : 0, spin: 0, stuur: fiets ? 0.3 : 0 });
    s.massa = SOORTEN[inh.soort].massa * 1.5; s.vuil = true; s.lod = -1;
    bezetPlek.set(i, s);
  }
  let parkT = 0;
  function vulParkeer() {
    for (const s of parkSlots) if (s.plek >= 0) {
      const q = plekken[s.plek];
      if (Math.hypot(q[0] - focus.x, q[1] - focus.z) > 150 || genomen.has(s.plek)) { bezetPlek.delete(s.plek); s.plek = -1; verberg(s); }
    }
    const vrij = parkSlots.filter(s => s.plek < 0);
    if (!vrij.length) return;
    const kand = [];
    for (let i = 0; i < plekken.length; i++) {
      if (bezetPlek.has(i)) continue;
      const d = Math.hypot(plekken[i][0] - focus.x, plekken[i][1] - focus.z);
      if (d < 120) { const inh = inhoud(i); if (inh) kand.push([d, i, inh]); }
    }
    kand.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < kand.length && vrij.length; k++) plaatsGeparkeerd(vrij.shift(), kand[k][1], kand[k][2]);
  }

  // ---------------------------------------------------------------- je eigen voertuig
  const eigen = { slot: null, staat: 'te voet', t: 0, duur: 0, rit: null, y: 0, vorige: { x: 0, y: 0, z: 0, ry: 0 }, nu: { x: 0, y: 0, z: 0, ry: 0 },
    van: new THREE.Vector3(), naar: new THREE.Vector3(), spin: 0, inv: { g: 0, r: 0, s: 0, h: false }, oogF: 0, laatsteGoed: [], plonsT: 0, wacht: null, stoot: 0, kijkT: 0 };
  const speler = systemen.lijst.find(s => s.naam === 'speler'), spelerInvoer = systemen.lijst.find(s => s.naam === 'speler-invoer');
  const camBewaar = {};
  function camIn(fiets) {
    Object.assign(camBewaar, { dh: PROFIEL.derde.hoogte, dz: PROFIEL.derde.zoom, eo: PROFIEL.eerste.oog, ev: PROFIEL.eerste.voor, bv: PROFIEL.boven.vooruit, bvm: PROFIEL.boven.vooruitMax,
      zoomD: cam.st.derdeZoomDoel, zoomB: cam.st.bovenZoomDoel, pitch: cam.st.pitchDerde });
    const staand = cam.st.staand;
    PROFIEL.derde.hoogte = fiets ? 1.55 : 1.3; PROFIEL.derde.zoom = fiets ? [2.6, 6] : [4.5, 10];
    PROFIEL.eerste.voor = 0; PROFIEL.boven.vooruit = 0.6; PROFIEL.boven.vooruitMax = 12;
    cam.st.derdeZoomDoel = fiets ? (staand ? 4.6 : 3.8) : (staand ? 8.0 : 6.5);
    cam.st.bovenZoomDoel = fiets ? cam.st.bovenZoomDoel : (staand ? 42 : 30);
    cam.st.pitchDerde = (staand ? 16 : 12) * D;
  }
  function camUit() {
    if (!('dh' in camBewaar)) return;
    PROFIEL.derde.hoogte = camBewaar.dh; PROFIEL.derde.zoom = camBewaar.dz; PROFIEL.eerste.oog = camBewaar.eo; PROFIEL.eerste.voor = camBewaar.ev;
    PROFIEL.boven.vooruit = camBewaar.bv; PROFIEL.boven.vooruitMax = camBewaar.bvm;
    cam.st.derdeZoomDoel = camBewaar.zoomD; cam.st.bovenZoomDoel = camBewaar.zoomB; cam.st.pitchDerde = camBewaar.pitch;
    for (const k of Object.keys(camBewaar)) delete camBewaar[k];
  }
  // wereldpunt van een lokaal punt van een wagen (x rechts, z naar achter)
  const wereld = (pose, lx, lz, uit) => { const c = Math.cos(pose.ry), s = Math.sin(pose.ry); uit.x = pose.x + c * lx - s * lz; uit.z = pose.z + s * lx + c * lz; return uit; };
  const _p = { x: 0, z: 0 }, _p2 = { x: 0, z: 0 };

  // wat kun je hier nemen? (binnen 2,4 m van de bestuurdersdeur; fiets en scooter 1,6 m van het midden)
  function kandidaat() {
    let best = null, bd = 1e9;
    const px = sp.nu.x, pz = sp.nu.z;
    const kijk = (s, bron) => {
      if (!s.zichtbaar && s.lod < 0 && !(s.plek >= 0) && bron !== 'los') return;
      const pose = s.pose;
      if (Math.abs(pose.x - px) > 6 || Math.abs(pose.z - pz) > 6) return;
      const auto = SOORTEN[s.soort].klasse === 'auto';
      let d;
      if (auto) { wereld(pose, s.m.deur[0], s.m.deur[1], _p); d = Math.hypot(_p.x - px, _p.z - pz); if (d > 2.4) { const dm = Math.hypot(pose.x - px, pose.z - pz); if (dm < SOORTEN[s.soort].L / 2 + 0.9) d = 2.3; } }
      else d = Math.hypot(pose.x - px, pose.z - pz) * (2.4 / 1.6);
      if (d <= 2.4 && d < bd) { bd = d; best = { s, bron }; }
    };
    for (const s of parkSlots) if (s.plek >= 0) kijk(s, 'park');
    for (const s of losSlots) if (!s.vrij) kijk(s, 'los');
    if (verkeer) for (const a of verkeer.agenten) if (a.actief && a.v < 1.5) kijk(agentSlot.get(a), 'verkeer');
    return best;
  }
  function vrijLos() {
    let s = losSlots.find(x => x.vrij);
    if (!s) { // de verste die niet van jou is
      let bd = -1; for (const x of losSlots) if (x !== eigen.slot) { const d = Math.hypot(x.pose.x - focus.x, x.pose.z - focus.z); if (d > bd) { bd = d; s = x; } }
    }
    s.vrij = false; return s;
  }
  function instappen(k) {
    const bron = k.s, soort = bron.soort, auto = SOORTEN[soort].klasse === 'auto';
    const s = vrijLos();
    zetSoort(s, soort, '#' + bron.kleur.getHexString(), auto ? 0 : 2);
    s.kleur.copy(bron.kleur); G.b.setColorAt(s.lakI, s.kleur);
    Object.assign(s.pose, bron.pose);
    s.zonderBerijder = true;
    if (k.bron === 'park') { genomen.add(bron.plek); bezetPlek.delete(bron.plek); bron.plek = -1; verberg(bron); }
    else if (k.bron === 'verkeer') { verkeer.weg(bron.agent); verberg(bron); }
    else if (bron !== s) { bron.vrij = true; verberg(bron); }
    const rit = s.rit || nieuweRit(soort);
    Object.assign(rit, nieuweRit(soort, s.pose.x, s.pose.z, s.pose.ry)); rit.v = k.bron === 'los' && s.rit ? s.rit.v : 0;
    s.rit = rit;
    eigen.slot = s; eigen.rit = rit; eigen.staat = 'in'; eigen.t = 0; eigen.duur = auto ? 0.8 : 0.35; eigen.y = s.pose.y;
    eigen.van.copy(sp.nu); eigen.spin = 0; eigen.oogF = 0; eigen.laatsteGoed.length = 0; eigen.inv.s = 0;
    Object.assign(eigen.vorige, s.pose); Object.assign(eigen.nu, s.pose);
    speler.aan = false; spelerInvoer.aan = false;
    sp.wens.x = sp.wens.z = 0; sp.vx = sp.vz = 0;
    camIn(!auto);
    bus?.stuur('voertuig:in', { soort, bron: k.bron });
  }
  function uitstappen() {
    const s = eigen.slot, auto = s.auto, rit = eigen.rit;
    const springt = Math.abs(rit.v) > 30 / 3.6;
    // uitstapplek: bestuurderskant, anders de andere kant, anders achter
    const kanten = auto ? [[s.m.deur[0], s.m.deur[1]], [-s.m.deur[0], s.m.deur[1]], [0, SOORTEN[s.soort].L / 2 + 0.7]] : [[-0.7, 0], [0.7, 0], [0, 1.3]];
    let plek = null;
    for (const [lx, lz] of kanten) {
      wereld(eigen.nu, lx, lz, _p);
      const sp0 = vloer ? vloer.span(_p.x, _p.z, eigen.y + 0.2, 0.5) : { y: eigen.y };
      if (!sp0) continue;
      if (bots.afstand(_p.x, _p.z, sp0.y, sp0.y + 1.8) < 0.32) continue;
      plek = { x: _p.x, y: sp0.y, z: _p.z }; break;
    }
    if (!plek) return false;   // klem tussen muren: blijf zitten
    eigen.staat = 'uit'; eigen.t = 0; eigen.duur = springt ? 0.3 : auto ? 0.6 : 0.35; eigen.naar.set(plek.x, plek.y, plek.z); eigen.springt = springt;
    return true;
  }
  function klaarUit() {
    const s = eigen.slot;
    sp.agent.x = eigen.naar.x; sp.agent.z = eigen.naar.z; sp.agent.y = eigen.naar.y; sp.agent.goedX = sp.agent.x; sp.agent.goedZ = sp.agent.z;
    sp.nu.copy(eigen.naar); sp.vorige.copy(eigen.naar); sp.teken.copy(eigen.naar);
    sp.ry = sp.ryVorige = sp.ryTeken = eigen.nu.ry; sp.ryDoel = sp.ry; sp.vx = sp.vz = 0;
    speler.aan = true; spelerInvoer.aan = true;
    s.alarm = false; s.zonderBerijder = true; s.lod = -1;
    eigen.slot = null; eigen.staat = 'te voet';
    camUit();
    bus?.stuur('voertuig:uit', { soort: s.soort });
  }

  // na een plons: terug op een veilige plek van ≥ 2 s geleden
  function terugzetten() {
    const l = eigen.laatsteGoed; const nu = performance.now();
    let p = null; for (let i = l.length - 1; i >= 0; i--) if (nu - l[i].t > 2000) { p = l[i]; break; }
    if (!p) p = l[0];
    const rit = eigen.rit, s = eigen.slot;
    if (p) { rit.x = p.x; rit.z = p.z; rit.psi = rit.theta = p.ry; eigen.y = p.y; }
    rit.v = 0; rit.omega = 0; rit.kap = rit.hel = 0;
    Object.assign(eigen.nu, { x: rit.x, y: eigen.y, z: rit.z, ry: rit.psi }); Object.assign(eigen.vorige, eigen.nu);
    eigen.staat = 'rijden'; s.vuil = true;
    melding(TEKST.plons, 2.5);
  }

  // ---------------------------------------------------------------- knoppen en melding (DOM; luisteraars zitten in invoer.js)
  const knop = (naam, tekst, stijl) => { const b = document.createElement('button'); b.type = 'button'; b.className = 's2-knop'; b.dataset.knop = naam; b.textContent = tekst; b.hidden = true; Object.assign(b.style, stijl); laag.appendChild(b); return b; };
  const staandNu = () => innerHeight > innerWidth;
  const knopIn = knop('instappen', TEKST.in, { minWidth: '56px', height: '56px', borderRadius: '28px', padding: '0 16px', background: 'rgba(14,18,26,.72)', border: '2px solid rgba(233,196,106,.85)' });
  const knopRem = aanraak ? knop('rem', TEKST.rem, { width: '72px', height: '72px', borderRadius: '50%', padding: '0' }) : null;
  const knopHand = aanraak ? knop('handrem', TEKST.handrem, { width: '64px', height: '64px', borderRadius: '50%', padding: '0', fontSize: '12px' }) : null;
  const renKnop = laag.querySelector('[data-knop="rennen"]');
  const meld = document.createElement('div'); meld.className = 's2-melding'; meld.hidden = true; laag.appendChild(meld);
  let meldT = 0;
  function melding(t, s) { meld.textContent = t; meld.hidden = false; meldT = s; }
  let uiStaat = '';
  function zetUi(kand) {
    const rijdt = eigen.staat === 'rijden', staand = staandNu();
    const label = rijdt ? (eigen.slot.auto ? TEKST.uit : TEKST.af) : kand ? (SOORTEN[kand.s.soort].klasse === 'auto' ? TEKST.in : TEKST.op) : '';
    const sleutel = label + '|' + rijdt + '|' + staand;
    if (sleutel === uiStaat) return; uiStaat = sleutel;
    knopIn.hidden = !label;
    knopIn.textContent = aanraak ? label : label + ' (F)';
    // situatieknop: staand (40, 236), liggend (70, 186) vanaf rechtsonder; op een computer onderaan in het midden
    if (aanraak) Object.assign(knopIn.style, { right: `calc(${(staand ? 40 : 70)}px + env(safe-area-inset-right))`, bottom: `calc(${(staand ? 236 : 186) - 28}px + env(safe-area-inset-bottom))`, left: '', transform: 'translateX(50%)' });
    else Object.assign(knopIn.style, { left: '50%', bottom: '28px', right: '', transform: 'translateX(-50%)' });
    if (knopRem) { knopRem.hidden = !rijdt; Object.assign(knopRem.style, { right: `calc(${(staand ? 64 : 92) - 36}px + env(safe-area-inset-right))`, bottom: `calc(${(staand ? 132 : 84) - 36}px + env(safe-area-inset-bottom))` }); }
    if (knopHand) { knopHand.hidden = !rijdt || !eigen.slot.auto; Object.assign(knopHand.style, { right: `calc(${(staand ? 150 : 190) - 32}px + env(safe-area-inset-right))`, bottom: `calc(${(staand ? 64 : 52) - 32}px + env(safe-area-inset-bottom))` }); }
    if (renKnop) renKnop.hidden = rijdt;
  }

  // ---------------------------------------------------------------- systemen
  let kand = null, kandT = 0, klok = 0;
  const rijInv = { as: { x: 0, y: 0 }, rem: false, hand: false, sprint: false };
  systemen.voeg({ naam: 'voertuig-invoer', fase: 'invoer', prio: 20, beeld() {
    const f = invoer.knop('instappen', 'voertuig').gedrukt;
    const rem = invoer.knop('rem', 'voertuig').vast, hand = invoer.knop('handrem', 'voertuig').vast, ren = invoer.knop('rennen', 'voertuig').vast;
    if (eigen.staat === 'rijden' || eigen.staat === 'in') {
      const as = invoer.as('lopen'); rijInv.as.x = as.x; rijInv.as.y = as.y;
      rijInv.rem = rem; rijInv.hand = hand || (!aanraak && ren && eigen.slot.auto); rijInv.sprint = ren && !eigen.slot.auto;
      if (as.x || as.y || rem || hand) invoer.effect('lopen');
    }
    if (f) {
      if (eigen.staat === 'rijden') uitstappen();
      else if (eigen.staat === 'te voet') { const k = kandidaat(); if (k) instappen(k); }
    }
  } });

  const _obbA = { x: 0, z: 0, psi: 0, hl: 0, hb: 0, massa: 0, vx: 0, vz: 0, dx: 0, dz: 0, dvx: 0, dvz: 0 };
  function andereWagens(cb) {
    for (const s of parkSlots) if (s.plek >= 0) cb(s, 'park');
    for (const s of losSlots) if (!s.vrij && s !== eigen.slot) cb(s, 'los');
    if (verkeer) for (const a of verkeer.agenten) if (a.actief) cb(agentSlot.get(a), 'verkeer');
  }
  function stapEigen(dt) {
    const s = eigen.slot, rit = eigen.rit, p = SOORTEN[s.soort];
    Object.assign(eigen.vorige, eigen.nu);
    if (eigen.staat === 'plons') {
      eigen.t += dt;
      const f = Math.min(1, eigen.t / 0.55);
      rit.x += Math.sin(rit.psi) * Math.max(0, rit.v) * dt * (1 - f); rit.z -= Math.cos(rit.psi) * Math.max(0, rit.v) * dt * (1 - f);
      eigen.y = eigen.plonsY - 2.2 * f * f; rit.kap = -0.45 * f;
      if (eigen.t > 1.5) terugzetten();
    } else if (eigen.staat === 'rijden' || eigen.staat === 'uit' || eigen.staat === 'in') {
      const inv = eigen.inv;
      if (eigen.staat === 'rijden' && eigen.t >= 0) leesInvoer(inv, rit, rijInv.as, { stick: aanraak, yaw: cam.loopYaw, handrem: rijInv.hand, rem: rijInv.rem, dt, sprint: rijInv.sprint });
      else { inv.g = 0; inv.r = Math.abs(rit.v) > 0.1 ? (eigen.springt ? 0.15 : 1) : 0; inv.h = false; inv.s *= 0.9; }
      const x0 = rit.x, z0 = rit.z, p0 = rit.psi;
      stapRit(rit, inv, dt, 0.95);
      const geraakt = botsWereld(bots, rit, p, eigen.y, x0, z0, p0);
      eigen.stoot = geraakt ? geraakt.stoot : 0;
      // andere wagens
      andereWagens((o, bron) => {
        const op = o.pose; if (Math.abs(op.x - rit.x) > 8 || Math.abs(op.z - rit.z) > 8) return;
        const q = SOORTEN[o.soort];
        _obbA.x = op.x; _obbA.z = op.z; _obbA.psi = op.ry; _obbA.hl = q.L / 2; _obbA.hb = q.B / 2; _obbA.massa = bron === 'verkeer' ? q.massa : (o.massa || q.massa);
        const a = bron === 'verkeer' ? o.agent : null;
        _obbA.vx = a ? a.dx * a.v : 0; _obbA.vz = a ? a.dz * a.v : 0;
        const b = botsWagens(rit, p, _obbA); if (!b) return;
        eigen.stoot = Math.max(eigen.stoot, b.stoot);
        if (a) verkeer.stoot(a, _obbA.dx, _obbA.dz);
        else { op.x += _obbA.dx; op.z += _obbA.dz; o.vuil = true; if (b.stoot > 3) o.alarm = true; }
      });
      // water: duwt hij tegen een lage kaderand met water erachter, dan plons
      if (eigen.staat === 'rijden' && (eigen.stoot > 1.5 || (geraakt && Math.abs(rit.v) > 0.5)) && waterVoor(bots, vloer, rit, p, eigen.y)) {
        eigen.staat = 'plons'; eigen.t = 0; eigen.plonsY = eigen.y; rit.v = Math.max(3, eigen.stoot + Math.abs(rit.v)); eigen.spatT = 0;
        bus?.stuur('voertuig:plons', { x: rit.x, z: rit.z });
      }
      // hoogte uit de vloer (voor- en achteras: helling van een brug)
      if (eigen.staat !== 'plons' && vloer) {
        const fx = Math.sin(rit.psi), fz = -Math.cos(rit.psi), h = p.wb / 2;
        const yv = vloer.hoogte(rit.x + fx * h, rit.z + fz * h, eigen.y + 0.1, 0.45), ya = vloer.hoogte(rit.x - fx * h, rit.z - fz * h, eigen.y + 0.1, 0.45);
        const ym = vloer.hoogte(rit.x, rit.z, eigen.y + 0.1, 0.45);
        const yd = ym ?? (yv !== null && ya !== null ? (yv + ya) / 2 : eigen.y);
        eigen.y += (yd - eigen.y) * Math.min(1, dt * 25);
        eigen.helling = yv !== null && ya !== null ? Math.atan2(yv - ya, p.wb) : 0;
        const sp0 = vloer.span(rit.x, rit.z, eigen.y + 0.1, 0.45, BIT.RIJDEN | BIT.LOPEN);
        if (sp0 && sp0.ruimte > 14 && Math.abs(rit.v) > 0.5) {
          const l = eigen.laatsteGoed, nu = performance.now();
          if (!l.length || nu - l[l.length - 1].t > 400) { l.push({ x: rit.x, y: eigen.y, z: rit.z, ry: rit.psi, t: nu }); if (l.length > 16) l.shift(); }
        }
      }
    }
    Object.assign(eigen.nu, { x: rit.x, y: eigen.y, z: rit.z, ry: rit.psi });
    eigen.spin -= rit.v * dt / (p.r || 0.3);
    // overgangen
    if (eigen.staat === 'in' || eigen.staat === 'uit') {
      eigen.t += dt;
      if (eigen.staat === 'in' && eigen.t >= eigen.duur) { eigen.staat = 'rijden'; eigen.t = 0; }
      else if (eigen.staat === 'uit' && eigen.t >= eigen.duur) { klaarUit(); return; }
    }
    // de speler volgt: in de wagen op de stoel (camera en streaming volgen sp.teken)
    sp.vorige.copy(sp.nu);
    sp.ryVorige = sp.ry; sp.ry = rit.psi;
    zetSpelerPlek(sp.nu);
    sp.vx = Math.sin(rit.theta) * rit.v; sp.vz = -Math.cos(rit.theta) * rit.v;
    sp.agent.x = rit.x; sp.agent.z = rit.z; sp.agent.y = eigen.y;
  }
  // waar de speler (en dus de camera) is: overgang van de stoep naar de stoel en terug; in de wagen het midden, en in de
  // eerste persoon het oog van de bestuurder
  function zetSpelerPlek(uit, pose = eigen.nu) {
    const s = eigen.slot, m = s.m;
    const f = eigen.oogF;
    wereld(pose, m.oog[0] * f, m.oog[2] * f, _p2);
    const y = pose.y;
    if (eigen.staat === 'in') {
      const k = Math.min(1, eigen.t / eigen.duur), e = k * k * (3 - 2 * k);
      uit.set(eigen.van.x + (_p2.x - eigen.van.x) * e, eigen.van.y + (y - eigen.van.y) * e, eigen.van.z + (_p2.z - eigen.van.z) * e);
    } else if (eigen.staat === 'uit') {
      const k = Math.min(1, eigen.t / eigen.duur), e = k * k * (3 - 2 * k);
      uit.set(_p2.x + (eigen.naar.x - _p2.x) * e, y + (eigen.naar.y - y) * e, _p2.z + (eigen.naar.z - _p2.z) * e);
    } else uit.set(_p2.x, y, _p2.z);
  }

  // de speler te voet: niet door wagens heen lopen
  function duwSpeler() {
    const a = sp.agent, r = a.r || 0.3;
    andereWagens((o) => {
      const op = o.pose; if (Math.abs(op.x - a.x) > 4 || Math.abs(op.z - a.z) > 4) return;
      const q = SOORTEN[o.soort], c = Math.cos(op.ry), s = Math.sin(op.ry);
      const rx = a.x - op.x, rz = a.z - op.z;
      const lx = rx * c + rz * s, lz = -rx * s + rz * c;      // lokaal: x rechts, z naar achter
      const hb = q.B / 2 + r, hl = q.L / 2 + r;
      if (Math.abs(lx) >= hb || Math.abs(lz) >= hl) return;
      const ox = hb - Math.abs(lx), oz = hl - Math.abs(lz);
      let nx = lx, nz = lz;
      if (ox < oz) nx = Math.sign(lx) * hb; else nz = Math.sign(lz) * hl;
      a.x = op.x + nx * c - nz * s; a.z = op.z + nx * s + nz * c;
    });
    sp.nu.x = a.x; sp.nu.z = a.z;
  }

  let verkeerMs = 0;
  systemen.voeg({ naam: 'voertuig', fase: 'sim', hz: 60, prio: 15, stap(dt) {
    const t1 = performance.now();
    klok += dt;
    if (eigen.slot && eigen.staat !== 'te voet') stapEigen(dt);
    else duwSpeler();
    // achtergelaten wagens rollen uit
    for (const s of losSlots) if (!s.vrij && s !== eigen.slot && s.rit && Math.abs(s.rit.v) > 0.05) {
      const r = s.rit, x0 = r.x, z0 = r.z, p0 = r.psi;
      stapRit(r, { g: 0, r: 0.25, s: 0, h: false }, dt, 0.95); botsWereld(bots, r, SOORTEN[s.soort], s.pose.y, x0, z0, p0);
      Object.assign(s.pose, { x: r.x, z: r.z, ry: r.psi }); s.vuil = true;
    }
    meten?.zet('voertuig', performance.now() - t1);
  }, teken(alpha) {
    if (!eigen.slot || eigen.staat === 'te voet') return;
    const a = eigen.vorige, b = eigen.nu, pose = eigen.slot.pose, rit = eigen.rit;
    pose.x = a.x + (b.x - a.x) * alpha; pose.y = a.y + (b.y - a.y) * alpha; pose.z = a.z + (b.z - a.z) * alpha;
    pose.ry = a.ry + hoek(b.ry - a.ry) * alpha; pose.kap = rit.kap + (eigen.helling || 0) * -1; pose.hel = rit.hel;
    pose.spin = eigen.spin; pose.stuur = rit.stuurHoek; eigen.slot.vuil = true;
    zetSpelerPlek(sp.teken, pose);
    sp.ryTeken = pose.ry;
  } });

  // verkeer: hindernissen (speler, je wagen, losse en geparkeerde wagens dichtbij) en de stap
  systemen.voeg({ naam: 'verkeer', fase: 'sim', hz: 60, prio: 40, stap(dt) {
    if (!verkeer) return;
    const t1 = performance.now();
    focus.x = sp.nu.x; focus.z = sp.nu.z;
    hind.length = 0;
    if (eigen.slot && eigen.staat !== 'te voet') {
      const r = eigen.rit, q = SOORTEN[eigen.slot.soort], fx = Math.sin(r.psi), fz = -Math.cos(r.psi), h = Math.max(0, q.L / 2 - q.B / 2);
      for (const k of [-1, 0, 1]) hind.push({ x: r.x + fx * h * k, z: r.z + fz * h * k, r: q.B / 2, vx: fx * r.v, vz: fz * r.v });
    } else hind.push({ x: sp.nu.x, z: sp.nu.z, r: 0.35, vx: sp.vx, vz: sp.vz });
    for (const s of losSlots) if (!s.vrij && s !== eigen.slot) hind.push({ x: s.pose.x, z: s.pose.z, r: SOORTEN[s.soort].B / 2 + 0.6, vx: 0, vz: 0 });
    for (const s of parkSlots) if (s.plek >= 0 && Math.abs(s.pose.x - focus.x) < 70 && Math.abs(s.pose.z - focus.z) < 70) {
      // alleen wat (verschoven) op de rijbaan staat telt; een geparkeerde wagen op zijn plek staat 2 m opzij
      const q = plekken[s.plek]; if (Math.hypot(s.pose.x - q[0], s.pose.z - q[1]) > 0.5) hind.push({ x: s.pose.x, z: s.pose.z, r: 1.2, vx: 0, vz: 0 });
    }
    verkeer.stap(dt);
    verkeerMs = performance.now() - t1;
    meten?.zet('verkeer', verkeerMs);
  } });
  systemen.voeg({ naam: 'parkeren', fase: 'sim', hz: 2, prio: 45, stap() { focus.x = sp.nu.x; focus.z = sp.nu.z; vulParkeer(); } });

  // camera bijsturen in de wagen (vóór de camerafase)
  systemen.voeg({ naam: 'voertuig-camera', fase: 'na', prio: 30, beeld(alpha, dt) {
    if (!eigen.slot || eigen.staat === 'te voet') return;
    const st = cam.st, rit = eigen.rit, stand = cam.huidige;
    // eerste persoon: het draaipunt schuift in 0,3 s naar het oog van de bestuurder
    const doelF = stand === 'eerste' ? 1 : 0;
    eigen.oogF += (doelF - eigen.oogF) * Math.min(1, dt / 0.12);
    PROFIEL.eerste.oog = eigen.slot.m.oog[1];
    const sindsKijk = st.tijd - st.laatsteKijk;
    if (!st.overgang && eigen.staat === 'rijden') {
      if (stand === 'derde' && sindsKijk > 1.0) st.kijkYaw += hoek(rit.psi - st.kijkYaw) * (1 - Math.exp(-3 * dt));
      if (stand === 'eerste') {
        const d = hoek(st.kijkYaw - rit.psi), m = 110 * D;
        if (Math.abs(d) > m) st.kijkYaw = rit.psi + Math.sign(d) * m;
        if (sindsKijk > 1.5) st.kijkYaw += hoek(rit.psi - st.kijkYaw) * (1 - Math.exp(-3 * dt));
        else st.kijkYaw += (rit.psi - (rit.psi - rit.omega * dt)) ;   // draait mee met de wagen
      }
    }
  } });

  // tekenen: LOD, matrices, lampen, schaduw, koplampvlekken; de speler weg als hij in de wagen zit
  let spatI = -1;
  systemen.voeg({ naam: 'voertuig-teken', fase: 'teken', prio: -4, beeld(alpha, dt) {
    const t1 = performance.now();
    const c = cam.camera, ortho = c.isOrthographicCamera;
    _pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); frustum.setFromProjectionMatrix(_pm);
    const cx = ortho ? sp.teken.x : c.position.x, cz = ortho ? sp.teken.z : c.position.z, cy = ortho ? sp.teken.y + 20 : c.position.y;
    const lf = stand.lod || 1, l0 = 25 * lf, l1 = 90 * lf, l2 = 220;
    const nacht = U.uLampen.value > 0.03;
    let nb = 0, nl = 0;
    const toon = (s, rem, knip, vooruit, eigenWagen) => {
      const p = s.pose, q = SOORTEN[s.soort];
      const d = Math.hypot(p.x - cx, p.z - cz, (p.y - cy) * 0.5) * (ortho ? 1.6 : 1);
      if (d > l2) { verberg(s); return; }
      const lod = eigenWagen ? 0 : d < l0 ? 0 : d < l1 ? 1 : 2;
      if (s.lod !== lod || !s.zichtbaar) zetLod(s, lod);
      if (s.vuil || lod === 0) { plaatsSlot(s); s.vuil = false; }
      lampen(s, rem, knip, klok);
      if (d < 80 && nb < blob.count + 1e9) {
        const w = q.klasse === 'auto' ? q.B + 0.5 : 0.75, l = q.klasse === 'auto' ? q.L + 0.5 : 1.9;
        _e.set(0, -p.ry, 0); _q.setFromEuler(_e); _v.set(p.x, p.y + 0.025, p.z); _s.set(w, 1, l); _m.compose(_v, _q, _s); _s.set(1, 1, 1);
        blob.setMatrixAt(nb++, _m);
      }
      if (nacht && vooruit && lod < 2 && nl < 48 && q.klasse === 'auto') {
        const fx = Math.sin(p.ry), fz = -Math.cos(p.ry), k = q.L / 2 + 6.2;
        _e.set(0, -p.ry, 0); _q.setFromEuler(_e); _v.set(p.x + fx * k, p.y + 0.04, p.z + fz * k); _s.set(0.36, 1, 0.95); _m.compose(_v, _q, _s); _s.set(1, 1, 1);
        bundel.setMatrixAt(nl++, _m);
      }
    };
    if (verkeer) for (const a of verkeer.agenten) {
      const s = agentSlot.get(a);
      if (!a.actief) { if (s.actief) { s.actief = false; verberg(s); } continue; }
      if (!s.actief) { s.actief = true; const kl = a.fiets ? kies(FIETS_LAK, Math.random()) : kies(LAK, Math.random()); s.kleur.set(kl); G.b.setColorAt(s.lakI, s.kleur); s.zonderBerijder = false; s.lod = -1; }
      const p = s.pose; p.x = a.x; p.y = a.y; p.z = a.z; p.ry = a.ry; p.kap = 0; p.hel = a.fiets ? a.hel : 0; p.spin = -a.afgelegd / s.m.p.r; p.stuur = 0; s.vuil = true;
      toon(s, a.remt, a.knipper, true, false);
    }
    for (const s of parkSlots) if (s.plek >= 0) toon(s, false, 0, false, false);
    for (const s of losSlots) if (!s.vrij) toon(s, s === eigen.slot && eigen.rit && eigen.rit.remt, 0, s === eigen.slot && eigen.staat === 'rijden', s === eigen.slot);
    blob.count = nb; blob.instanceMatrix.needsUpdate = nb > 0;
    bundel.count = nl; bundel.instanceMatrix.needsUpdate = nl > 0;
    // eigen wagen: bestuurder zichtbaar in boven en derde, niet in de eerste persoon; de speler zelf weg zolang hij erin zit
    if (eigen.slot) {
      const s = eigen.slot, inWagen = eigen.staat === 'rijden' || eigen.staat === 'plons' || (eigen.staat === 'in' && eigen.t > eigen.duur * 0.45) || (eigen.staat === 'uit' && eigen.t < eigen.duur * 0.4);
      const zonder = !inWagen || (cam.huidige === 'eerste' && !cam.inOvergang && s.auto);
      if (zonder !== s.zonderBerijder) { s.zonderBerijder = zonder; s.lod = -1; zetLod(s, 0); plaatsSlot(s); }
      if (inWagen) sp.mesh.visible = false;
      // koplampen van je eigen wagen: de spot uit de lichtpool
      const spot = licht?.pool?.lichten?.[0];
      if (spot) {
        if (nacht && s.auto && inWagen) {
          const p = s.pose, fx = Math.sin(p.ry), fz = -Math.cos(p.ry), q = SOORTEN[s.soort];
          spot.position.set(p.x + fx * (q.L / 2), p.y + 0.75, p.z + fz * (q.L / 2)); spot.target.position.set(p.x + fx * 18, p.y - 0.5, p.z + fz * 18);
          spot.target.updateMatrixWorld(); spot.intensity = 40 * U.uLampen.value; spot.distance = 34; spot.color.set('#fff1d6');
        } else if (spot.intensity !== 0) spot.intensity = 0;
      }
    }
    // plons: kroon van spatwater
    if (eigen.staat === 'plons') {
      if (spatI < 0) spatI = O.b.addInstance(oid('spat'));
      const f = Math.min(1, eigen.t / 0.9), r = eigen.rit;
      _e.set(0, 0, 0); _q.setFromEuler(_e); _v.set(r.x, -1.42, r.z); _s.set(0.8 + 1.6 * f, Math.max(0.01, Math.sin(f * Math.PI) * 1.3), 0.8 + 1.6 * f); _m.compose(_v, _q, _s); _s.set(1, 1, 1);
      O.b.setMatrixAt(spatI, _m); O.b.setVisibleAt(spatI, f < 1);
    } else if (spatI >= 0) O.b.setVisibleAt(spatI, false);
    // knoppen (10 Hz) en melding
    kandT -= dt;
    if (kandT <= 0) { kandT = 0.1; kand = eigen.staat === 'te voet' ? kandidaat() : null; }
    zetUi(kand);
    if (meldT > 0) { meldT -= dt; if (meldT <= 0) meld.hidden = true; }
    meten?.zet('voertuig-teken', performance.now() - t1);
  } });

  // alle programma's van de voertuigen nu compileren (opwarmen gebeurt achter het laadscherm): met de lichten van de scène
  vulParkeer();
  for (const s of slots) if (!s.soort) zetSoort(s, 'hatchback', '#888', 0);
  try {
    for (const s of [...G.ids.keys()].slice(0, 1)) void s;
    const proef = slots[0]; zetLod(proef, 0); plaatsSlot(proef);
    blob.count = 1; bundel.count = 1;
    R.renderer.compile(groep, cam.camera, scene);
    blob.count = 0; bundel.count = 0; verberg(proef);
  } catch (e) { console.warn('voertuigen compileren', e && e.message); }

  const vt = {
    M, verkeer, eigen, slots, parkSlots, losSlots, G: G.b, O: O.b, blob, bundel, aantallen: n, W, plekken,
    bouwMs: Math.round(performance.now() - t0),
    // een los voertuig neerzetten (tests, missies)
    maak(soort, kleur, x, z, ry) {
      const s = vrijLos(); zetSoort(s, soort, kleur, 0); s.zonderBerijder = true;
      const y = vloer ? (vloer.hoogte(x, z, 0.3, 0.8) ?? 0) : 0;
      Object.assign(s.pose, { x, y, z, ry, kap: 0, hel: 0, spin: 0, stuur: 0 }); s.rit = nieuweRit(soort, x, z, ry); s.lod = -1; s.vuil = true;
      return s;
    },
    in(s) { if (eigen.staat !== 'te voet') return false; instappen({ s: s || kandidaat()?.s, bron: losSlots.includes(s) ? 'los' : s?.plek >= 0 ? 'park' : 'verkeer' }); return true; },
    uit() { return eigen.staat === 'rijden' ? uitstappen() : false; },
    kandidaat,
    rijInv,
    info() {
      return { verkeer: verkeer ? verkeer.info() : null, eigen: eigen.staat, soort: eigen.slot?.soort || null, v: eigen.rit ? +eigen.rit.v.toFixed(2) : 0,
        geparkeerd: parkSlots.filter(s => s.plek >= 0).length, verkeerMs: +verkeerMs.toFixed(3), driehoekenGlas: G.b.geometry?.index ? null : null, bouwMs: vt.bouwMs };
    },
  };
  // S2 bestaat pas na het laden; daar haken we ons aan bij het eerste beeld
  systemen.voeg({ naam: 'voertuig-s2', fase: 'hud', prio: 98, beeld() { if (globalThis.S2 && !globalThis.S2.voertuigen) globalThis.S2.voertuigen = vt; } });
  meten?.gpu('voertuigen:modellen', M.bytes);
  return vt;
}
