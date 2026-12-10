// Eén cameracontroller met drie profielen (04 §8.1, advies 08 §3.1-3.3).
// - Overgang = beide profielen elk beeld uitrekenen en mengen met smootherstep; afstand logaritmisch, yaw via de kortste
//   hoek, bolbotsing ook tijdens de overgang. Boven ↔ derde 0,60 s, derde ↔ eerste 0,30 s, boven ↔ eerste 0,75 s via derde.
//   Tijdens de overgang telt kijkinvoer niet, lopen wel. "Direct" knipt (de ditherwipe van 0,12 s komt met de HUD).
// - Kijken wordt per beeld toegepast, na de interpolatie, vlak voor het tekenen.
// - Bovenstand: camerapositie gesnapt op het spelpixelraster zolang er geen overgang loopt (tegen kruipen, b04 §10).
//   cam.stand('boven'|'derde'|'eerste', {direct})   cam.volgende(±1)   cam.beeld(dt, ...)
import * as THREE from '../../vendor/three.module.min.js';
import { PROFIEL, DUUR, smootherstep, kortsteHoek, demp, vfovHorPlus, nieuweUitvoer, meng } from './profielen.js';

const D = THREE.MathUtils.degToRad;
export const STANDEN = ['boven', 'derde', 'eerste'];

export function maakCamera({ bots, hoogteOp, inst, bus, aanraak }) {
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1600);
  camera.rotation.order = 'YXZ';
  const st = {
    stand: 'derde', overgang: null, snap: true, staand: false,
    bovenYaw: D(200), bovenYawDoel: D(200), bovenZoom: null, bovenZoomDoel: null,
    kijkYaw: D(90), pitchDerde: D(PROFIEL.derde.pitch), pitchEerste: 0,
    derdeZoom: null, derdeZoomDoel: null, schouderKant: 1,
    botsAfstand: 99, laatsteKijk: 0, tijd: 0, spelerVerborgen: false,
    piv: { boven: new THREE.Vector3(), derde: new THREE.Vector3(), eerste: new THREE.Vector3() }, pivKlaar: false,
  };
  const uit = { boven: nieuweUitvoer(), derde: nieuweUitvoer(), eerste: nieuweUitvoer() };
  const mix = nieuweUitvoer(), mix2 = nieuweUitvoer();
  const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _b = new THREE.Vector3();
  
  function profielen(dt, sp, aspect) {
    const t = sp.teken, staand = aspect < 1;
    st.staand = staand;
    // boven
    const pb = PROFIEL.boven;
    let vx = sp.vx * pb.vooruit, vz = sp.vz * pb.vooruit; const vl = Math.hypot(vx, vz); if (vl > pb.vooruitMax) { vx *= pb.vooruitMax / vl; vz *= pb.vooruitMax / vl; }
    _b.set(t.x + vx, t.y + pb.hoogte, t.z + vz);
    if (!st.pivKlaar) st.piv.boven.copy(_b); else { st.piv.boven.x = demp(st.piv.boven.x, _b.x, pb.kDraai, dt); st.piv.boven.y = demp(st.piv.boven.y, _b.y, pb.kDraai, dt); st.piv.boven.z = demp(st.piv.boven.z, _b.z, pb.kDraai, dt); }
    if (st.bovenZoomDoel === null) st.bovenZoomDoel = st.bovenZoom = staand ? pb.afstandStaand : pb.afstand;
    st.bovenZoom = demp(st.bovenZoom, st.bovenZoomDoel, pb.kZoom, dt);
    st.bovenYaw = st.bovenYaw + kortsteHoek(st.bovenYawDoel - st.bovenYaw) * (1 - Math.exp(-pb.kYaw * dt));
    Object.assign(uit.boven, { yaw: st.bovenYaw, pitch: D(pb.pitch), afstand: st.bovenZoom, schouder: 0, vfov: staand ? pb.vfovStaand : pb.vfov, near: pb.near });
    uit.boven.draaipunt.copy(st.piv.boven);
    // derde
    const pd = PROFIEL.derde;
    _b.set(t.x, t.y + pd.hoogte, t.z);
    if (!st.pivKlaar) st.piv.derde.copy(_b); else { st.piv.derde.x = demp(st.piv.derde.x, _b.x, pd.kHor, dt); st.piv.derde.z = demp(st.piv.derde.z, _b.z, pd.kHor, dt); st.piv.derde.y = demp(st.piv.derde.y, _b.y, pd.kVert, dt); }
    if (st.derdeZoomDoel === null) st.derdeZoomDoel = st.derdeZoom = staand ? pd.afstandStaand : pd.afstand;
    st.derdeZoom = demp(st.derdeZoom, st.derdeZoomDoel, pd.kZoom, dt);
    Object.assign(uit.derde, { yaw: st.kijkYaw, pitch: st.pitchDerde, afstand: st.derdeZoom, schouder: (staand ? pd.schouderStaand : pd.schouder) * st.schouderKant,
      vfov: vfovHorPlus(inst.w.beeldhoekDerde, pd.hMax, pd.vStaand, aspect), near: pd.near });
    uit.derde.draaipunt.copy(st.piv.derde);
    // eerste: oog 1,68 m, 0,10 m voor het hoofd; horizontaal geen demping, verticaal alleen treden
    const pe = PROFIEL.eerste;
    _b.set(t.x + Math.sin(st.kijkYaw) * pe.voor, t.y + pe.oog, t.z - Math.cos(st.kijkYaw) * pe.voor);
    st.piv.eerste.x = _b.x; st.piv.eerste.z = _b.z; st.piv.eerste.y = st.pivKlaar ? demp(st.piv.eerste.y, _b.y, pe.kVert, dt) : _b.y;
    Object.assign(uit.eerste, { yaw: st.kijkYaw, pitch: st.pitchEerste, afstand: 0, schouder: 0, vfov: vfovHorPlus(inst.w.beeldhoekEerste, pe.hMax, pe.vStaand, aspect), near: pe.near });
    uit.eerste.draaipunt.copy(st.piv.eerste);
    st.pivKlaar = true;
  }

  const cam = {
    camera, st,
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
      Object.assign(mix, { yaw: o.yaw, pitch: o.pitch, afstand: o.afstand, schouder: o.schouder, vfov: o.vfov, near: o.near }); mix.draaipunt.copy(o.draaipunt);

      // positie: draaipunt + schouder, dan afstand terug langs (yaw, pitch)
      const cy = Math.cos(mix.yaw), sy = Math.sin(mix.yaw), cp = Math.cos(mix.pitch), spp = Math.sin(mix.pitch);
      _d.set(sy * cp, -spp, -cy * cp); _r.set(cy, 0, sy);
      _p.copy(mix.draaipunt).addScaledVector(_r, mix.schouder);
      let afstand = mix.afstand;
      const bovenAandeel = st.stand === 'boven' && !st.overgang;
      if (!bovenAandeel && afstand > 0.3 && bots) {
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
      // spelpixelraster in de bovenstand: het draaipunt afronden in het grondvlak, zó dat het punt onder het draaipunt per
      // stap precies hele spelpixels verschuift: opzij in stappen van één spelpixel (ps), vooruit in stappen van ps / sin(pitch)
      // (de grond ligt schuin onder de camera). Wat dichterbij of verder staat verschuift bijna even veel (kleine beeldhoek).
      if (bovenAandeel && st.snap && spelpx.h > 0) {
        const ps = 2 * afstand * Math.tan(D(mix.vfov) / 2) / spelpx.h, pv = ps / Math.max(0.2, spp);
        const a = _p.x * cy + _p.z * sy, b = _p.x * sy - _p.z * cy;       // langs rechts (cy, sy) en vooruit (sy, −cy)
        const da = Math.round(a / ps) * ps - a, db = Math.round(b / pv) * pv - b;
        _p.x += cy * da + sy * db; _p.z += sy * da - cy * db;
        _p.y = Math.round(_p.y / (ps / Math.max(0.2, cp))) * (ps / Math.max(0.2, cp));
      }
      camera.position.copy(_p).addScaledVector(_d, -afstand);
      const vloer = hoogteOp(camera.position.x, camera.position.z) + 0.25;
      if (camera.position.y < vloer) camera.position.y = vloer;
      camera.rotation.set(-mix.pitch, -mix.yaw, 0);
      if (camera.fov !== mix.vfov || camera.near !== mix.near || camera.aspect !== aspect) {
        camera.fov = mix.vfov; camera.near = mix.near; camera.aspect = aspect; camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      // speler weg als de camera te dichtbij komt (eerste persoon, steeg)
      st.spelerVerborgen = (st.stand === 'eerste' && !st.overgang) || (afstand < 0.6 && mix.afstand < 1.5) || (st.overgang && mix.afstand < 0.6);
      return mix;
    },
  };
  return cam;
}
