// Licht van de stad (04 §5.4-5.6). Alles wat met de tijd verandert is een uniform, een kleur of een sterkte: van tijd
// wisselen maakt nooit een nieuw shaderprogramma (b04 §4). De lichtpool (1 spot + 3 punt) bestaat vanaf het laden, op elke
// stand gelijk, en staat ongebruikt op sterkte 0.
//   licht.zetTijd(uur, weer)       alleen uniforms, kleuren en sterktes
//   licht.pool.zet(i, {pos, kleur, sterkte})
import * as THREE from '../../vendor/three.module.min.js';

// De momenten uit 04 §5.6 als sleutelpunten in speltijd (uur). az = richting van het licht (0 = noord, met de klok mee);
// 's nachts is het "zonlicht" maanlicht. lampen en ramen: deel van de lampen aan en drempel voor ramen.
const M = {
  nacht:   { zon: '#8fa6e8', zonI: 0.30, hoogte: 35, az: 200, lucht: '#1e2c4e', grond: '#121219', hemiI: 0.45, mist: '#1a2440', rho: 0.0011, a: 0.0012, bel: 1.6, warmte: -0.10, verz: 0.88, con: 1.10, ramen: 0.15, top: '#0b1228' },
  schemer: { zon: '#ffb48a', zonI: 1.1, hoogte: 4, az: 75, lucht: '#6e80ad', grond: '#3a3030', hemiI: 0.6, mist: '#b8a0a4', rho: 0.0010, a: 0.0030, bel: 1.3, warmte: 0.02, verz: 1.00, con: 1.04, ramen: 0.25, top: '#4a5a8a' },
  ochtend: { zon: '#fff2dc', zonI: 2.6, hoogte: 22, az: 110, lucht: '#a9c4e4', grond: '#6a5b4c', hemiI: 1.05, mist: '#cfdbe4', rho: 0.0008, a: 0.0018, bel: 1.0, warmte: 0, verz: 1.04, con: 1.04, ramen: 0, top: '#6f9bd0' },
  middag:  { zon: '#fff0d8', zonI: 3.0, hoogte: 40, az: 180, lucht: '#b4cdea', grond: '#6a5b4c', hemiI: 1.15, mist: '#d4e0e8', rho: 0.0007, a: 0.0012, bel: 1.0, warmte: 0, verz: 1.08, con: 1.06, ramen: 0, top: '#5f95d6' },
  laat:    { zon: '#ffe2b8', zonI: 2.8, hoogte: 20, az: 245, lucht: '#a8bede', grond: '#6a5546', hemiI: 1.0, mist: '#dcd8d0', rho: 0.0008, a: 0.0014, bel: 1.0, warmte: 0.04, verz: 1.10, con: 1.06, ramen: 0, top: '#6a95cc' },
  goud:    { zon: '#ffad66', zonI: 2.3, hoogte: 8, az: 275, lucht: '#8a9cc4', grond: '#5a4434', hemiI: 0.75, mist: '#f0b483', rho: 0.0010, a: 0.0020, bel: 1.1, warmte: 0.10, verz: 1.12, con: 1.08, ramen: 0.20, top: '#4a6aa8' },
  blauw:   { zon: '#ff8a6a', zonI: 0.6, hoogte: 1, az: 292, lucht: '#34488a', grond: '#2a2430', hemiI: 0.55, mist: '#3e4a72', rho: 0.0010, a: 0.0016, bel: 1.4, warmte: -0.04, verz: 1.02, con: 1.08, ramen: 0.40, top: '#1c2a5c' },
};
const SLEUTELS = [[0, M.nacht], [4, M.nacht], [5, M.schemer], [8, M.ochtend], [11, M.middag], [15, M.middag], [17, M.laat],
  [19.5, M.goud], [21.5, M.blauw], [23, { ...M.nacht, ramen: 0.35 }], [24, M.nacht]];
export const MOMENTEN = { nacht: 2, ochtend: 8, middag: 13, avond: 19.6, blauw: 21.6 };

// echte zonhoogte (graden) voor de lampen: op < 4° gaan de lantaarns aan (04 §5.5)
export const zonHoogte = uur => 42 * Math.sin(Math.PI * (uur - 5.3) / 15.2);

const _a = new THREE.Color(), _b = new THREE.Color();
function meng(uur) {
  uur = ((uur % 24) + 24) % 24;
  let i = 0; while (i < SLEUTELS.length - 2 && SLEUTELS[i + 1][0] <= uur) i++;
  const [t0, a] = SLEUTELS[i], [t1, b] = SLEUTELS[i + 1], f = t1 > t0 ? (uur - t0) / (t1 - t0) : 0;
  const uit = {};
  for (const k of Object.keys(a)) {
    if (typeof a[k] === 'number') uit[k] = a[k] + (b[k] - a[k]) * f;
    else uit[k] = '#' + _a.set(a[k]).lerp(_b.set(b[k]), f).getHexString();
  }
  // richting: kortste weg
  let d = ((b.az - a.az + 540) % 360) - 180; uit.az = a.az + d * f;
  return uit;
}

export function maakLicht(scene, stand) {
  const U = {
    uZon: { value: new THREE.Vector3(0, 1, 0) },          // richting naar het licht
    uZonKleur: { value: new THREE.Color() },             // kleur × sterkte (glinstering op water, lucht)
    uMistKleur: { value: new THREE.Color() },
    uMistZon: { value: new THREE.Color() },
    uMistRho: { value: 0.0008 }, uMistA: { value: 0.0015 }, uMistB: { value: 1 / 8 },
    uLampen: { value: 0 },                                // lantaarns, lampkappen, etalages 0..1
    uRaamDrempel: { value: 0 },                           // ramen met zaad < drempel branden
    uTijd: { value: 0 },                                  // seconden, voor het water
    uLuchtTop: { value: new THREE.Color() }, uLuchtHor: { value: new THREE.Color() },
    // doorkijk in de bovenstand (04 §8.1): cirkel van 11% van de beeldhoogte rond de speler, 2 × 2 dither
    uDoorSpeler: { value: new THREE.Vector2(-999, -999) }, uDoorStraal: { value: 0 }, uDoorDiepte: { value: 0 },
    uDoorOog: { value: new THREE.Vector3() }, uDoorRicht: { value: new THREE.Vector3(0, -1, 0) },   // diepte langs de kijkrichting (ook orthografisch)
    // voetpunt van de speler (wereld/wereld.js): de doorkijk snijdt alleen weg wat tussen camera en speler staat
    uDoorVoet: { value: new THREE.Vector3(0, -999, 0) },
    uMistOog: { value: new THREE.Vector3() },             // waar de mist vanaf telt (camera.js)
    // nachtkaart (04 §5.5): ringtextuur 1024² met de lantaarns per chunk (wereld/wereld.js); in de proefstraat leeg
    tNacht: { value: null }, uNachtAan: { value: 0 },
  };
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
  const zon = new THREE.DirectionalLight(0xffffff, 3); zon.castShadow = true;
  zon.shadow.mapSize.set(stand.schaduwKaart, stand.schaduwKaart);
  const d = stand.schaduwDoos;
  Object.assign(zon.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 1, far: 260 });
  // E2b: normalBias ±1,6 schaduwtexel (was 0,035 m < één texel van 6 cm): bij lage zon gaf dat schaduwacne, strepen die
  // over de bestrating kropen en flikkerden. Bias iets ruimer voor de schuine zon van de avond.
  zon.shadow.bias = -0.0008; zon.shadow.normalBias = 1.6 * 2 * d / stand.schaduwKaart; zon.shadow.intensity = 0.85;
  scene.add(zon); scene.add(zon.target);

  // vaste lichtpool vanaf het laden (b04 §4): 1 spot (eigen koplampen) + 3 punt (zaklamp, sirene, flits)
  const pool = [new THREE.SpotLight(0xffffff, 0, 30, THREE.MathUtils.degToRad(20), 0.4, 1.6)];
  for (let i = 0; i < 3; i++) pool.push(new THREE.PointLight(0xffffff, 0, 16, 1.6));
  for (const p of pool) { p.castShadow = false; p.position.set(0, -50, 0); scene.add(p); if (p.target) scene.add(p.target); }

  const toestand = { uur: 13, weer: null, nu: null, focus: new THREE.Vector3(), lut: null };
  const licht = {
    U, zon, hemi, toestand,
    pool: {
      lichten: pool,
      zet(i, { pos, kleur, sterkte }) { const p = pool[i]; if (pos) p.position.copy(pos); if (kleur) p.color.set(kleur); if (sterkte !== undefined) p.intensity = sterkte; },
    },
    // alleen uniforms, kleuren en sterktes; geeft de waarden terug voor de nabewerking (belichting en LUT)
    zetTijd(uur, weer = null) {
      const m = meng(uur); toestand.uur = uur; toestand.weer = weer; toestand.nu = m;
      const h = THREE.MathUtils.degToRad(m.hoogte), az = THREE.MathUtils.degToRad(m.az);
      // x oost, z zuid: noord = −z
      U.uZon.value.set(Math.sin(az) * Math.cos(h), Math.sin(h), -Math.cos(az) * Math.cos(h)).normalize();
      zon.color.set(m.zon); zon.intensity = m.zonI;
      // E2b: hemelicht × 1,45 (cartoon met realistische toets: schaduwkanten leesbaar, daken niet dichtgeslibd)
      hemi.color.set(m.lucht); hemi.groundColor.set(m.grond); hemi.intensity = m.hemiI * 1.45;
      U.uZonKleur.value.set(m.zon).multiplyScalar(m.zonI);
      U.uMistKleur.value.set(m.mist); U.uMistZon.value.set(m.mist).lerp(_a.set(m.zon), 0.6);
      U.uMistRho.value = m.rho; U.uMistA.value = m.a;
      U.uLuchtTop.value.set(m.top); U.uLuchtHor.value.set(m.mist);
      const zh = zonHoogte(uur);
      U.uLampen.value = Math.min(1, Math.max(0, (4 - zh) / 2));
      U.uRaamDrempel.value = m.ramen;
      licht.volg(toestand.focus);
      return m;
    },
    // de schaduwcamera volgt het focuspunt, afgerond op het texelraster (04 §5.5)
    volg(focus) {
      toestand.focus.copy(focus);
      const stap = 2 * stand.schaduwDoos / stand.schaduwKaart;
      // afronden in het vlak van de schaduwcamera: afronden in wereld-x/z is genoeg voor een vaste lichtrichting
      const fx = Math.round(focus.x / stap) * stap, fz = Math.round(focus.z / stap) * stap;
      zon.target.position.set(fx, 0, fz);
      zon.position.set(fx, 0, fz).addScaledVector(U.uZon.value, 120);
      zon.target.updateMatrixWorld(); zon.updateMatrixWorld();
    },
  };
  return licht;
}
