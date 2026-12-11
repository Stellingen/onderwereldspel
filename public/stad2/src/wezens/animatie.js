// Animatie van de speler (04 §6.2, LOD0: mengen op de CPU, elk beeld). Staan, lopen, rennen en draaien met vloeiende
// overgangen (0,15 s); de fase volgt de afgelegde weg, dus de voeten schuiven niet. Draaien ter plaatse zet kleine
// stapjes; draaien in beweging laat het lichaam in de bocht hangen. Zonder THREE (de pose gaat via persoon3d.pose).
//   const a = maakAnimator(spec, been); a.beeld(dt, { v, draai }) → pose
import { nieuwePose, gang, staan, mengPose, pasLengte } from './cyclus.js';
import { BOT } from './skelet.js';
import { hash } from './kleding.js';

export const MENG = 0.15;          // s, overgang tussen standen (04: meng 0,15)

export function maakAnimator(spec, been, { snelheden = { lopen: 2.0, rennen: 5.5 } } = {}) {
  const pStaan = nieuwePose(), pGang = nieuwePose(), uit = nieuwePose();
  const kant = (hash(spec.persoon || 'x') & 1) ? 1 : -1, houding = spec.lijf.houding;
  const a = {
    fase: 0, loop: 0, ren: 0, t: 0, leun: 0, v: 0,
    pose: uit,
    // v = snelheid over de grond (m/s), draai = draaisnelheid van het lichaam (rad/s)
    beeld(dt, { v, draai = 0 }) {
      dt = Math.min(dt, 0.1);
      a.t += dt;
      const k = 1 - Math.exp(-dt / (MENG / 3));                         // 95% in 0,15 s
      // draaien ter plaatse: stapjes alsof je 0,25 m per radiaal loopt
      const stap = Math.min(1.2, Math.abs(draai) * 0.25);
      const vEff = Math.max(v, v < 0.4 ? stap : 0);
      const doelLoop = vEff > 0.12 ? 1 : 0;
      a.loop += (doelLoop - a.loop) * k;
      const renDoel = Math.min(1, Math.max(0, (v - snelheden.lopen) / (snelheden.rennen - snelheden.lopen)));
      a.ren += (renDoel - a.ren) * k;
      a.v += (vEff - a.v) * k;
      const vg = Math.max(0.6, a.v);
      a.fase = (a.fase + vEff * dt / pasLengte(vg, a.ren)) % 1;
      // stilstaan midden in een pas: de fase loopt door naar de dichtstbijzijnde stand met beide voeten neer
      if (!doelLoop && a.loop > 0.02) {
        const doel = a.fase < 0.25 ? 0 : a.fase < 0.75 ? 0.5 : 1;
        a.fase = (a.fase + (doel - a.fase) * k) % 1;
      }
      const leunDoel = Math.max(-0.22, Math.min(0.22, -draai * v * 0.045));
      a.leun += (leunDoel - a.leun) * k;

      staan(pStaan, a.t, been, { kant, houding });
      if (a.loop > 0.001) { gang(pGang, a.fase, vg, a.ren, been); mengPose(uit, pStaan, pGang, a.loop); }
      else mengPose(uit, pStaan, pStaan, 0);
      // in de bocht hangen (heel het lichaam), het hoofd kijkt de bocht in
      uit.rot[BOT.bekken * 3 + 2] += a.leun;
      uit.rot[BOT.hoofd * 3 + 1] += Math.max(-0.35, Math.min(0.35, -draai * 0.08));
      return uit;
    },
  };
  return a;
}
