// De lus (04 §2.1): vaste simulatiestap 1/60 s met een accu en interpolatie; meer dan 4 stappen achter = accu leeg, niet
// inhalen. Systemen met hz 30/10/2 hebben een eigen accu. Per beeld: invoer → sim (0..4×) → interpoleren → camera → tekenen
// → hud. Fps-plafond per toestel (telefoon 30). Geen setInterval of setTimeout in de engine; THREE.Timer, geen Clock.
// Pauze ('tab', 'menu', 'minispel', 'laden', 'context'): simulatie stil, het laatste beeld blijft staan.
import * as THREE from '../../vendor/three.module.min.js';

export const STAP = 1 / 60;

export function maakLus(systemen, meten) {
  const timer = new THREE.Timer();
  const redenen = new Set();
  let fps = 60, laatste = -1, accu = 0, simTijd = 0, gestart = false, handmatig = false, rafId = 0;
  const lus = {
    beeldNr: 0,          // getekende beelden
    simTijd: 0,
    alpha: 0,
    stappenLaatste: 0,
    interval: 0,         // ms tussen de laatste twee getekende beelden
    zetFps(n) { fps = n; },
    get fps() { return fps; },
    get gepauzeerd() { return redenen.size > 0; },
    redenen,
    start() { if (gestart) return; gestart = true; rafId = requestAnimationFrame(tik); },
    pauze(reden) { redenen.add(reden); },
    hervat(reden) { redenen.delete(reden); if (!redenen.size) { laatste = -1; timer.reset?.(); } },
    // voor tests en meten: de lus met de hand doordraaien met een vaste dt (ms)
    handmatig(aan) { handmatig = aan; if (aan) cancelAnimationFrame(rafId); else { laatste = -1; rafId = requestAnimationFrame(tik); } },
    stapBeeld(ms) { beeld(performance.now(), ms / 1000); },
  };

  function tik(t) {
    if (!handmatig) rafId = requestAnimationFrame(tik);
    if (redenen.size) return;
    if (laatste >= 0 && t - laatste < 1000 / fps - 3) return;   // plafond: dit vsync-moment overslaan
    timer.update(t);
    const dt = laatste < 0 ? STAP : Math.min(0.25, timer.getDelta());
    lus.interval = laatste < 0 ? 0 : t - laatste;
    laatste = t;
    beeld(t, dt);
  }

  function beeld(t, dt) {
    const t0 = performance.now();
    meten.nieuwBeeld();
    const F = systemen.perFase;
    for (const s of F.invoer) if (s.aan) s.beeld(0, dt);
    // vaste stap
    accu += dt; let n = 0;
    while (accu >= STAP && n < 4) {
      for (const s of F.sim) {
        if (!s.aan) continue;
        if (s.hz === 60) s.stap(STAP, simTijd);
        else { s._acc += STAP; const h = 1 / s.hz; if (s._acc >= h) { s._acc -= h; s.stap(h, simTijd); } }
      }
      simTijd += STAP; accu -= STAP; n++;
    }
    if (n === 4 && accu >= STAP) accu = 0;      // te ver achter: niet inhalen
    lus.stappenLaatste = n; lus.simTijd = simTijd;
    const alpha = lus.alpha = accu / STAP;
    for (const s of F.sim) if (s.aan && s.teken) s.teken(alpha);
    for (const fase of ['na', 'camera', 'teken', 'hud']) for (const s of F[fase]) {
      if (!s.aan) continue;
      const ts = performance.now(); s.beeld(alpha, dt); meten.zet(s.naam, performance.now() - ts);
    }
    lus.beeldNr++;
    meten.zet('werk', performance.now() - t0);
    meten.zet('interval', lus.interval);
    void t;
  }
  return lus;
}
