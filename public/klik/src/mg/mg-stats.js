/* mg/mg-stats.js (M1-09, ontwerp 02 §4.1 en §4.5, advies 02-techniek/10 §5.1 en 02-techniek/08 §3.7).
 *
 * Metingen van één spel, zonder DOM:
 *   MG.maakMeter()          → meter
 *     meter.frame(d)        frametijd in ms (na de pauzegrens)
 *     meter.mediaan(n)      mediane frametijd over de laatste n beelden (60): voor de correctie en de doekstap
 *     meter.p90(n)          p90 over de laatste n beelden
 *     meter.latentie(ms)    tijd van een druk tot het beeld waarin hij te zien is
 *     meter.samen(timing, extra) → stats {fps, frame_p95, latentie_med, latentie_p95, fout_med, fout_sd, n_timing, …}
 *   MG.mediaan(lijst), MG.kwantiel(lijst, q)
 * Na afloop gaat {spel, bron, n, fout_med, fout_sd, fps, correctie} mee met het einde van de klus (02 §4.5).
 */
(function (w) {
  'use strict';
  const MG = w.MG = w.MG || {};

  function kwantiel(lijst, q) {
    if (!lijst.length) return null;
    const s = lijst.slice().sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(q * s.length))];
  }
  MG.kwantiel = kwantiel;
  MG.mediaan = l => kwantiel(l, 0.5);
  const rond = (x, n) => (x == null || !isFinite(x) ? null : Math.round(x * 10 ** n) / 10 ** n);

  MG.maakMeter = function () {
    const frames = [];
    const lat = [];
    let som = 0;
    return {
      frames, lat,
      frame(d) { if (d > 0) { frames.push(d); som += d; } },
      mediaan(n) { return MG.mediaan(frames.slice(-(n || 60))); },
      p90(n) { return kwantiel(frames.slice(-(n || 60)), 0.9); },
      latentie(ms) { if (ms >= 0) lat.push(ms); },
      samen(timing, extra) {
        const f = (timing || []).filter(x => x.binnen).map(x => x.fout);
        const gem = f.length ? f.reduce((a, b) => a + b, 0) / f.length : null;
        const sd = f.length > 1 ? Math.sqrt(f.reduce((a, b) => a + (b - gem) * (b - gem), 0) / (f.length - 1)) : null;
        return Object.assign({
          fps: frames.length ? rond(1000 / (som / frames.length), 1) : null,
          frame_p95: rond(kwantiel(frames, 0.95), 1),
          frames: frames.length,
          latentie_med: rond(MG.mediaan(lat), 1),
          latentie_p95: rond(kwantiel(lat, 0.95), 1),
          fout_med: rond(MG.mediaan(f), 1),
          fout_sd: rond(sd, 1),
          n_timing: f.length
        }, extra || {});
      }
    };
  };
})(globalThis);
