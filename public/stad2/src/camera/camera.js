// Eén cameracontroller met drie profielen (04 §8.1, advies 08 §3.1-3.3).
// - Overgang = beide profielen elk beeld uitrekenen en mengen met smootherstep; afstand logaritmisch, yaw via de kortste
//   hoek, bolbotsing ook tijdens de overgang. Boven ↔ derde 0,60 s, derde ↔ eerste 0,30 s, boven ↔ eerste 0,75 s via derde.
//   Tijdens de overgang telt kijkinvoer niet, lopen wel. "Direct" knipt (de ditherwipe van 0,12 s komt met de HUD).
// - Kijken wordt per beeld toegepast, na de interpolatie, vlak voor het tekenen.
// - Bovenstand ORTHOGRAFISCH (besluit groepseigenaar, b04 §10 punt 3; advies 03 §3.1): beeldhoogte H = 2·afstand·tan(vfov/2)
//   op het draaipunt, camerapositie gesnapt op het spelpixelraster (langs de rechts- en de omhoogas van de camera, in stappen
//   van precies één spelpixel = H / spelpixels). Alles in beeld schuift dan per stap een heel aantal spelpixels: randen kruipen
//   niet. De overgang naar derde persoon begint als perspectief van 0,5° (niet te onderscheiden van orthografisch) en mengt in
//   ln(H) en ln(tan(vfov/2)) naar het derdepersoonsprofiel (profielen.js `meng`).
// - Smalle straten (advies 08 §3.3): vrije breedte opzij gemeten met twee bollen; steeg (half de vrije breedte < 1,2 m):
//   schouder naar de ruime kant, pitch +8°; krap (< 0,6 m, terug bij 1,0 m): camera op de schouder, poppetje weg.
//   cam.stand('boven'|'derde'|'eerste', {direct})   cam.volgende(±1)   cam.beeld(dt, ...)
//   cam.camera = de camera van dit beeld (orthografisch in de bovenstand, anders perspectief)
//   cam.mistOog = het punt waar de mist vanaf telt (uMistOog), ook tijdens de overgang op een redelijke afstand
import * as THREE from '../../vendor/three.module.min.js';
import { PROFIEL, DUUR, smootherstep, kortsteHoek, demp, vfovHorPlus, nieuweUitvoer, meng, beeldHoogte } from './profielen.js';

const D = THREE.MathUtils.degToRad;
export const STANDEN = ['boven', 'derde', 'eerste'];

export function maakCamera({ bots, hoogteOp, inst, bus, aanraak }) {
  const persp = new THREE.PerspectiveCamera(55, 1, 0.1, 1600);
  persp.rotation.order = 'YXZ';
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, PROFIEL.boven.orthoNear, 1600);
  ortho.rotation.order = 'YXZ';
  const st = {
    stand: 'derde', overgang: null, snap: true, staand: false,
    bovenYaw: D(200), bovenYawDoel: D(200), bovenZoom: null, bovenZoomDoel: null,
    kijkYaw: D(90), pitchDerde: D(PROFIEL.derde.pitch), pitchEerste: 0,
    derdeZoom: null, derdeZoomDoel: null, schouderKant: 1,
    botsAfstand: 99, laatsteKijk: 0, tijd: 0, spelerVerborgen: false,
    // smalle straten: vrij links/rechts (m, vanaf het lichaam), toestand en gedempte mengwaarden
    vrij: { links: 9, rechts: 9, half: 9 }, steeg: false, krap: false, steegF: 0, krapF: 0, steegKant: 1,
    piv: { boven: new THREE.Vector3(), derde: new THREE.Vector3(), eerste: new THREE.Vector3() }, pivKlaar: false,
    snapRest: new THREE.Vector2(),
  };
  const uit = { boven: nieuweUitvoer(), derde: nieuweUitvoer(), eerste: nieuweUitvoer() };
  const mix = nieuweUitvoer(), mix2 = nieuweUitvoer();
  const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _b = new THREE.Vector3();
  const _u = new THREE.Vector3(), _q = new THREE.Vector3();
  const mistOog = new THREE.Vector3();
  let actief = persp;

  // vrije ruimte opzij (haaks op de kijkrichting) op schouderhoogte, met de bol van de camera
  function meetVrij(sp) {
    const pd = PROFIEL.derde, cy = Math.cos(st.kijkYaw), sy = Math.sin(st.kijkYaw);
    _c.set(sp.teken.x, sp.teken.y + pd.hoogte, sp.teken.z);
    _q.set(_c.x + cy * pd.peil, _c.y, _c.z + sy * pd.peil);
    const rechts = bots ? bots.straal(_c, _q, pd.bol) * pd.peil : pd.peil;
    _q.set(_c.x - cy * pd.peil, _c.y, _c.z - sy * pd.peil);
    const links = bots ? bots.straal(_c, _q, pd.bol) * pd.peil : pd.peil;
    st.vrij.links = links; st.vrij.rechts = rechts;
    // half de vrije breedte: zo ver kan de camera opzij als je midden in de steeg staat. Is één kant open (≥ peil), dan
    // is het geen steeg, ook al loop je langs een gevel.
    st.vrij.half = (links >= pd.peil - 1e-3 || rechts >= pd.peil - 1e-3) ? pd.peil : (links + rechts) / 2;
    const h = st.vrij.half;
    if (!st.krap && h < pd.krap) st.krap = true; else if (st.krap && h >= pd.krapUit) st.krap = false;
    if (!st.steeg && h < pd.steeg) st.steeg = true; else if (st.steeg && h >= pd.steegUit) st.steeg = false;
    if (st.steeg && Math.abs(rechts - links) > 0.05) st.steegKant = rechts >= links ? 1 : -1;
  }

  function profielen(dt, sp, aspect) {
    const t = sp.teken, staand = aspect < 1;
    st.staand = staand;
    // boven (orthografisch)
    const pb = PROFIEL.boven;
    let vx = sp.vx * pb.vooruit, vz = sp.vz * pb.vooruit; const vl = Math.hypot(vx, vz); if (vl > pb.vooruitMax) { vx *= pb.vooruitMax / vl; vz *= pb.vooruitMax / vl; }
    _b.set(t.x + vx, t.y + pb.hoogte, t.z + vz);
    if (!st.pivKlaar) st.piv.boven.copy(_b); else { st.piv.boven.x = demp(st.piv.boven.x, _b.x, pb.kDraai, dt); st.piv.boven.y = demp(st.piv.boven.y, _b.y, pb.kDraai, dt); st.piv.boven.z = demp(st.piv.boven.z, _b.z, pb.kDraai, dt); }
    if (st.bovenZoomDoel === null) st.bovenZoomDoel = st.bovenZoom = staand ? pb.afstandStaand : pb.afstand;
    st.bovenZoom = demp(st.bovenZoom, st.bovenZoomDoel, pb.kZoom, dt);
    st.bovenYaw = st.bovenYaw + kortsteHoek(st.bovenYawDoel - st.bovenYaw) * (1 - Math.exp(-pb.kYaw * dt));
    Object.assign(uit.boven, { yaw: st.bovenYaw, pitch: D(pb.pitch), afstand: st.bovenZoom, schouder: 0, vfov: staand ? pb.vfovStaand : pb.vfov, near: pb.near, ortho: true });
    uit.boven.draaipunt.copy(st.piv.boven);
    // derde, met steeg en krap
    const pd = PROFIEL.derde;
    _b.set(t.x, t.y + pd.hoogte, t.z);
    if (!st.pivKlaar) st.piv.derde.copy(_b); else { st.piv.derde.x = demp(st.piv.derde.x, _b.x, pd.kHor, dt); st.piv.derde.z = demp(st.piv.derde.z, _b.z, pd.kHor, dt); st.piv.derde.y = demp(st.piv.derde.y, _b.y, pd.kVert, dt); }
    if (st.derdeZoomDoel === null) st.derdeZoomDoel = st.derdeZoom = staand ? pd.afstandStaand : pd.afstand;
    st.derdeZoom = demp(st.derdeZoom, st.derdeZoomDoel, pd.kZoom, dt);
    st.steegF = demp(st.steegF, st.steeg ? 1 : 0, pd.kSteeg, dt);
    st.krapF = demp(st.krapF, st.krap ? 1 : 0, pd.kSteeg, dt);
    let schouder = (staand ? pd.schouderStaand : pd.schouder) * st.schouderKant;
    if (st.steegF > 0.001) {
      // naar de ruime kant, en nooit verder opzij dan daar vrij is
      const ruim = Math.max(0, (st.steegKant > 0 ? st.vrij.rechts : st.vrij.links) - 0.05);
      const doel = st.steegKant * Math.min(Math.abs(schouder), ruim);
      schouder += (doel - schouder) * st.steegF;
    }
    // krap: op de schouder (iets opzij naar de ruime kant), vlak achter het hoofd
    const afstand = st.derdeZoom + (pd.krapAfstand - st.derdeZoom) * st.krapF;
    schouder *= 1 - 0.6 * st.krapF;
    Object.assign(uit.derde, { yaw: st.kijkYaw, pitch: st.pitchDerde + D(pd.steegPitch) * st.steegF * (1 - st.krapF), afstand, schouder,
      vfov: vfovHorPlus(inst.w.beeldhoekDerde, pd.hMax, pd.vStaand, aspect), near: pd.near, ortho: false });
    uit.derde.draaipunt.copy(st.piv.derde);
    // eerste: oog 1,68 m, 0,10 m voor het hoofd; horizontaal geen demping, verticaal alleen treden
    const pe = PROFIEL.eerste;
    _b.set(t.x + Math.sin(st.kijkYaw) * pe.voor, t.y + pe.oog, t.z - Math.cos(st.kijkYaw) * pe.voor);
    st.piv.eerste.x = _b.x; st.piv.eerste.z = _b.z; st.piv.eerste.y = st.pivKlaar ? demp(st.piv.eerste.y, _b.y, pe.kVert, dt) : _b.y;
    Object.assign(uit.eerste, { yaw: st.kijkYaw, pitch: st.pitchEerste, afstand: 0, schouder: 0, vfov: vfovHorPlus(inst.w.beeldhoekEerste, pe.hMax, pe.vStaand, aspect), near: pe.near, ortho: false });
    uit.eerste.draaipunt.copy(st.piv.eerste);
    st.pivKlaar = true;
  }

  const cam = {
    st, mistOog, mix,
    get camera() { return actief; },
    persp, ortho,
    get huidige() { return st.overgang ? st.overgang.naar : st.stand; },
    get inOvergang() { return !!st.overgang; },
    // de yaw waarmee lopen wordt omgerekend: de stand waar we heen gaan
    get loopYaw() { const s = cam.huidige; return s === 'boven' ? st.bovenYawDoel : st.kijkYaw; },
    stand(naam, { direct = inst.w.cameraWissel === 'direct', spelerRy } = {}) {
      if (!STANDEN.includes(naam) || naam === cam.huidige) return;
      const van = st.overgang ? st.overgang.naar : st.stand;
      // naar derde of eerste vanuit boven: yaw = de looprichting van de speler
      if (van === 'boven' && spelerRy !== undefined) st.kijkYaw = spelerRy;
      if (naam === 'eerste') st.pitchEerste = 0;
      if (naam === 'derde') st.pitchDerde = D(st.staand ? PROFIEL.derde.pitchStaand : PROFIEL.derde.pitch);
      if (direct) { st.overgang = null; st.stand = naam; }
      else {
        const sleutel = [van, naam].sort((a, b) => STANDEN.indexOf(a) - STANDEN.indexOf(b)).join('-');
        st.overgang = { van, naar: naam, t: 0, duur: DUUR[sleutel], via: sleutel === 'boven-eerste' };
        st.stand = naam;
      }
      st.botsAfstand = 99;
      inst.zet('camera', naam);
      bus?.stuur('camera:stand', { stand: naam });
    },
    volgende(richting = 1, spelerRy) { const i = STANDEN.indexOf(cam.huidige); cam.stand(STANDEN[(i + richting + 3) % 3], { spelerRy }); },
    standaard(aspect) { return inst.w.camera || (aanraak && aspect < 1 ? 'boven' : 'derde'); },
    zoom(n) {
      if (!n) return;
      const f = Math.pow(1.12, n);
      if (cam.huidige === 'boven') { const z = PROFIEL.boven.zoom; st.bovenZoomDoel = Math.min(z[1], Math.max(z[0], (st.bovenZoomDoel ?? 36) * f)); }
      else if (cam.huidige === 'derde') { const z = PROFIEL.derde.zoom; st.derdeZoomDoel = Math.min(z[1], Math.max(z[0], (st.derdeZoomDoel ?? 3.6) * f)); }
    },
    draaiBoven(stappen) { st.bovenYawDoel += stappen * D(45); },
    wisselSchouder() { st.schouderKant *= -1; },

    // per beeld, na de interpolatie: kijkinvoer van dit beeld toepassen, profielen mengen, botsen, snappen
    beeld(dt, sp, kijk, aspect, spelpx, invoer) {
      st.tijd += dt;
      // kijken
      const heeftKijk = kijk.dx !== 0 || kijk.dy !== 0;
      if (heeftKijk) {
        if (st.overgang) invoer?.vergeet('kijk');
        else {
          if (st.stand === 'boven') { st.bovenYaw += kijk.dx; st.bovenYawDoel += kijk.dx; }
          else {
            st.kijkYaw += kijk.dx;
            if (st.stand === 'derde') { const g = PROFIEL.derde.pitchGrens; st.pitchDerde = Math.min(D(g[1]), Math.max(D(g[0]), st.pitchDerde + kijk.dy)); }
            else { const g = PROFIEL.eerste.pitchGrens; st.pitchEerste = Math.min(D(g[1]), Math.max(D(g[0]), st.pitchEerste + kijk.dy)); }
          }
          st.laatsteKijk = st.tijd;
          invoer?.effect('kijk');
        }
      }
      // meedraaien (telefoon en controller): na 2 s zonder kijken, tijdens lopen, max 60°/s
      const meedraaien = inst.w.meedraaien ?? aanraak;
      if (meedraaien && st.stand === 'derde' && !st.overgang && st.tijd - st.laatsteKijk > 2 && Math.hypot(sp.vx, sp.vz) > 0.5) {
        const d = kortsteHoek(sp.ry - st.kijkYaw), m = D(60) * dt; st.kijkYaw += Math.max(-m, Math.min(m, d));
      }
      if (st.stand !== 'boven' || st.overgang) meetVrij(sp); else { st.steeg = st.krap = false; }
      profielen(dt, sp, aspect);
      // mengen
      let o;
      if (st.overgang) {
        const g = st.overgang; g.t += dt; const f = Math.min(1, g.t / g.duur);
        if (g.via) {
          const [a, b] = g.van === 'boven' ? ['boven', 'eerste'] : ['eerste', 'boven'];
          const grens = a === 'boven' ? 0.6 : 0.4;   // boven↔derde duurt langer dan derde↔eerste
          o = f < grens ? meng(uit[a], uit.derde, smootherstep(f / grens), mix2) : meng(uit.derde, uit[b], smootherstep((f - grens) / (1 - grens)), mix2);
        } else o = meng(uit[g.van], uit[g.naar], smootherstep(f), mix2);
        if (f >= 1) st.overgang = null;
      } else o = uit[st.stand];
      Object.assign(mix, { yaw: o.yaw, pitch: o.pitch, afstand: o.afstand, schouder: o.schouder, vfov: o.vfov, near: o.near, ortho: !!o.ortho }); mix.draaipunt.copy(o.draaipunt);

      // positie: draaipunt + schouder, dan afstand terug langs (yaw, pitch)
      const cy = Math.cos(mix.yaw), sy = Math.sin(mix.yaw), cp = Math.cos(mix.pitch), spp = Math.sin(mix.pitch);
      _d.set(sy * cp, -spp, -cy * cp); _r.set(cy, 0, sy);
      _p.copy(mix.draaipunt).addScaledVector(_r, mix.schouder);
      let afstand = mix.afstand;
      // bolbotsing (ook tijdens de overgang), niet in de bovenstand en niet zolang de camera nog hoog in de overgang hangt
      if (!mix.ortho && afstand > 0.05 && afstand < 40 && bots) {
        // draaipunt nooit in een muur: eerst een bol van het lichaamsmidden naar het draaipunt
        _b.set(sp.teken.x, sp.teken.y + 1.0, sp.teken.z);
        const t1 = bots.straal(_b, _p, PROFIEL.derde.bol);
        if (t1 < 1) _p.lerpVectors(_b, _p, Math.max(0, t1 - 0.02));
        _c.copy(_p).addScaledVector(_d, -afstand);
        const vrij = bots.straal(_p, _c, PROFIEL.derde.bol) * afstand;
        if (vrij < st.botsAfstand) st.botsAfstand = vrij;                       // erin direct
        else st.botsAfstand = demp(st.botsAfstand, vrij, PROFIEL.derde.kEruit, dt);   // eruit gedempt
        afstand = Math.min(afstand, st.botsAfstand);
      } else st.botsAfstand = 99;

      if (mix.ortho) {
        // ---- orthografisch: beeld van H × H·aspect op het draaipunt; aspect uit de spelpixels zodat één spelpixel precies ps is
        actief = ortho;
        const h = spelpx.h > 0 ? spelpx.h : 1, w = spelpx.w > 0 ? spelpx.w : h * aspect;
        const H = beeldHoogte(mix), ps = H / h;
        ortho.left = -ps * w / 2; ortho.right = ps * w / 2; ortho.top = H / 2; ortho.bottom = -H / 2;
        ortho.near = PROFIEL.boven.orthoNear; ortho.far = 1600; ortho.updateProjectionMatrix();
        ortho.rotation.set(-mix.pitch, -mix.yaw, 0); ortho.updateMatrix();
        // as van de camera: rechts = kolom 0, omhoog = kolom 1 van de rotatie
        const e = ortho.matrix.elements;
        _r.set(e[0], e[1], e[2]); _u.set(e[4], e[5], e[6]);
        // snappen: de projectie van het draaipunt op rechts en omhoog afronden op hele spelpixels
        if (st.snap) {
          const a = _p.dot(_r), b = _p.dot(_u), da = Math.round(a / ps) * ps - a, db = Math.round(b / ps) * ps - b;
          _p.addScaledVector(_r, da).addScaledVector(_u, db);
          st.snapRest.set(-da / ps, -db / ps);
        } else st.snapRest.set(0, 0);
        ortho.position.copy(_p).addScaledVector(_d, -afstand);
        ortho.updateMatrixWorld();
        mistOog.copy(ortho.position);
        st.spelerVerborgen = false;
        return mix;
      }

      // ---- perspectief (derde, eerste en de overgang)
      actief = persp;
      persp.position.copy(_p).addScaledVector(_d, -afstand);
      const vloer = hoogteOp(persp.position.x, persp.position.z) + 0.25;
      if (afstand < 60 && persp.position.y < vloer) persp.position.y = vloer;
      persp.rotation.set(-mix.pitch, -mix.yaw, 0);
      // tijdens de overgang vanuit boven staat de camera ver weg: near en far schuiven mee (diepte blijft scherp genoeg)
      const near = afstand > 200 ? afstand - 150 : mix.near, far = afstand > 200 ? afstand + 1600 : 1600;
      if (persp.fov !== mix.vfov || persp.near !== near || persp.far !== far || persp.aspect !== aspect) {
        persp.fov = mix.vfov; persp.near = near; persp.far = far; persp.aspect = aspect; persp.updateProjectionMatrix();
      }
      persp.updateMatrixWorld();
      // mist vanaf een redelijke afstand: nooit verder dan de bovenstand zelf (anders is het begin van de overgang één waas)
      mistOog.copy(_p).addScaledVector(_d, -Math.min(afstand, st.bovenZoom || PROFIEL.boven.afstand));
      // speler weg als de camera te dichtbij komt (eerste persoon, krap, steeg)
      st.spelerVerborgen = (st.stand === 'eerste' && !st.overgang) || (afstand < 0.6 && mix.afstand < 1.5) || (st.overgang && mix.afstand < 0.6)
        || (st.stand === 'derde' && st.krapF > 0.5);
      return mix;
    },
  };
  return cam;
}
