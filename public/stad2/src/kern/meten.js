// Meten (04 §11.6): tijd per systeem (p50/p95 over de laatste 120 beelden), eigen GPU-boekhouding, GL-draws (omwikkelde
// gl.draw*), calls en driehoeken per pas (hoofd, schaduw, post), en de vertraging van invoer tot beeld.
//   S2.meten.tijd(naam) → stop()   S2.meten.gpu(naam, bytes)
const VENSTER = 120;

class Reeks {
  constructor() { this.a = new Float32Array(VENSTER); this.n = 0; this.i = 0; this.laatst = 0; this._s = new Float32Array(VENSTER); }
  voeg(v) { this.a[this.i] = v; this.i = (this.i + 1) % VENSTER; if (this.n < VENSTER) this.n++; this.laatst = v; }
  p(q) {
    if (!this.n) return 0;
    const s = this._s.subarray(0, this.n); s.set(this.a.subarray(0, this.n)); s.sort();
    return s[Math.min(this.n - 1, Math.floor(q * this.n))];
  }
}

export function maakMeten() {
  const reeksen = new Map(), gpuPosten = new Map();
  let gl = null, glDraws = 0;
  const reeks = naam => { let r = reeksen.get(naam); if (!r) { r = new Reeks(); reeksen.set(naam, r); } return r; };
  const open = new Map();
  const meten = {
    beeld: { calls: 0, driehoeken: 0, schaduwCalls: 0, schaduwDriehoeken: 0, postCalls: 0, glDraws: 0, programmas: 0, nr: 0 },
    max: { calls: 0, driehoeken: 0, schaduwCalls: 0, schaduwDriehoeken: 0, glDraws: 0, totaalCalls: 0 },
    latentie: [],          // { soort, beeldBij, beeldEffect, tEvent, tKlaar, ms }
    reeks,
    tijd(naam) { const t0 = performance.now(); open.set(naam, t0); return t0; },
    klaar(naam) { const t0 = open.get(naam); if (t0 === undefined) return 0; const d = performance.now() - t0; reeks(naam).voeg(d); return d; },
    zet(naam, v) { reeks(naam).voeg(v); },
    p50(naam) { return reeks(naam).p(0.5); }, p95(naam) { return reeks(naam).p(0.95); },
    gpu(naam, bytes) { gpuPosten.set(naam, bytes); },
    gpuWeg(naam) { gpuPosten.delete(naam); },
    gpuSom() { let s = 0; for (const v of gpuPosten.values()) s += v; return s; },
    gpuPosten,
    // omwikkel de tekenaanroepen van de context; telt echte GL-draws (de maat zonder multi_draw)
    omwikkel(context) {
      gl = context;
      for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
        const orig = gl[f]; if (!orig) continue;
        gl[f] = function () { glDraws++; return orig.apply(this, arguments); };
      }
      const md = gl.getExtension('WEBGL_multi_draw');
      if (md) for (const f of ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']) {
        const orig = md[f]; if (!orig) continue;
        md[f] = function () { glDraws += arguments[arguments.length - 1] || 1; return orig.apply(this, arguments); };
      }
    },
    nieuwBeeld() { glDraws = 0; },
    glDraws() { return glDraws; },
    resetMax() { for (const k of Object.keys(meten.max)) meten.max[k] = 0; },
    alles() {
      const uit = {};
      for (const [k, r] of reeksen) uit[k] = { p50: +r.p(0.5).toFixed(2), p95: +r.p(0.95).toFixed(2), laatst: +r.laatst.toFixed(2) };
      return uit;
    },
  };
  return meten;
}
