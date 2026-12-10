// Debugpaneel (F3, ?debug=1; 04 §11.6): fps, beeldtijd p50/p95, tijd per systeem, calls per pas, GL-draws, driehoeken,
// programma's, geometrieën, texturen, eigen GPU-som, heap, stand en spelpixels. Bijgewerkt op 4 Hz, alleen tekst.
export function maakDebug({ laag, meten, lus, renderer, extra }) {
  const el = document.createElement('pre'); el.className = 's2-debug'; el.hidden = !new URLSearchParams(location.search).has('debug');
  laag.appendChild(el);
  let wacht = 0;
  const mb = b => (b / 1048576).toFixed(1);
  return {
    el,
    wissel() { el.hidden = !el.hidden; },
    systeem: {
      naam: 'debug', fase: 'hud', prio: 99,
      beeld(alpha, dt) {
        if (el.hidden) return;
        wacht -= dt; if (wacht > 0) return; wacht = 0.25;
        const b = meten.beeld, i = renderer.renderer.info, m = renderer.maat;
        const sys = meten.alles(), rij = n => sys[n] ? `${sys[n].p50.toFixed(2)} / ${sys[n].p95.toFixed(2)}` : '-';
        const heap = performance.memory ? mb(performance.memory.usedJSHeapSize) + ' MB' : 'onbekend';
        const iv = meten.p50('interval');
        const x = extra();
        el.textContent =
          `fps ${iv > 0 ? (1000 / iv).toFixed(0) : '-'} (plafond ${lus.fps}) · werk p50/p95 ${rij('werk')} ms\n` +
          `stand ${x.stand} · ${m.w}×${m.h} spelpixels (×${(+m.k).toFixed(2)}) · camera ${x.camera}\n` +
          `calls hoofd ${b.calls} · schaduw ${b.schaduwCalls} · post ${b.postCalls} · GL-draws ${b.glDraws}\n` +
          `driehoeken ${(b.driehoeken / 1000).toFixed(1)} k · schaduw ${(b.schaduwDriehoeken / 1000).toFixed(1)} k (max ${(meten.max.schaduwDriehoeken / 1000).toFixed(1)} k)\n` +
          `programma's ${i.programs.length} · geometrieën ${i.memory.geometries} · texturen ${i.memory.textures}\n` +
          `GPU (eigen telling) ${mb(meten.gpuSom())} MB · heap ${heap}\n` +
          `systemen p50/p95 ms: speler ${rij('speler-teken')} · camera ${rij('camera')} · tekenen ${rij('tekenen')}\n` +
          `speler ${x.speler} · tijd ${x.tijd}` + (x.chunks ? `\nchunks ${x.chunks}` : "");
      },
    },
  };
}
