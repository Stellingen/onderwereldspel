/* casino/geluid.js (M4-03, ontwerp 07 v2 §10, advies 07-casino/08 §3.5, 03-ui/06 §3.5): geluid op de audioklok.
 *
 * Eén AudioContext (latencyHint interactive), gemaakt bij de eerste tik; één ruisbuffer van 1 s, één keer gemaakt.
 * Alles gaat door kanaal Casino (S.inst.geluid[1], standaard aan) en een compressor. Geluid wordt nooit met setTimeout
 * gestart: wie een geluid op een tijdstip van de spelklok (performance.now) wil, roept plan(naam, tPerf) aan; een kleine
 * planner zet alles wat binnen 100 ms valt vast op de audioklok via getOutputTimestamp(). stop() haalt wat nog niet klonk.
 * Niets stapelt tot lawaai: hooguit 12 stemmen (de oudste stopt), hetzelfde geluid hooguit één keer per 50 ms en hooguit
 * vier keer per 250 ms, en hooguit 8 geluiden die binnen 100 ms beginnen (feest gaat altijd voor).
 *
 * Eigen klanken van een spel: klank(naam, fn) met fn(t, o, {toon, geruis}) → het geluid gaat door hetzelfde kanaal Casino,
 * dezelfde compressor en dezelfde grenzen als de vaste namen. Namen met een voorvoegsel per spel (sl.rol, mv.bom, ...); de
 * vaste namen en win en groot kun je niet overschrijven. toon(t, freq, duur, {vorm, naar, glij, sterkte, aan}),
 * geruis(t, duur, {soort, freq, naar, q, sterkte, aan, offset}).
 *
 * Vieren: feestgeluid (win, groot) mag alleen via feest(x) met x = uitbetaling / inzet > 1. Bij x ≤ 1 klinkt `terug`
 * (neutraal) of niets. Elk feestgeluid komt in log (voor de tests: nooit feest bij uitbetaling ≤ inzet).
 *
 *   OW.casino.geluid.speel(naam, {t, sterkte})   nu (of op audiotijd t)
 *   OW.casino.geluid.plan(naam, tPerf, opties)   op een tijdstip van performance.now() (planner in rAF, 100 ms vooruit)
 *   OW.casino.geluid.op(naam, tPerf, opties)     idem, maar meteen vast op de audioklok (geen rAF)
 *   OW.casino.geluid.feest(x, tPerf)             winst- of terug-geluid naar x
 *   OW.casino.geluid.klank(naam, fn)             eigen klank aanmelden (geeft true als dat lukte)
 *   OW.casino.geluid.stop()   .aan(bool)   .isAan()   .ontgrendel()   .log   .audioOp(tPerf)
 * Namen: fiche, weg, draai, bal, klak, kaart (delen), omdraai (een kaart gaat open), terug, win, groot, fout.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};

  let ctx = null, uit = null, ruis = null;
  const stemmen = [];
  const laatst = new Map();
  const wacht = [];                      // {naam, tPerf, o}
  const log = [];
  let planner = 0;

  function aanStand() {
    const v = C.voorkeur ? C.voorkeur() : {};
    if (v.stil === true) return false;
    const g = w.S && w.S.inst && Array.isArray(w.S.inst.geluid) ? w.S.inst.geluid : null;
    return !g || g[1] > 0;
  }
  function volume() {
    const g = w.S && w.S.inst && Array.isArray(w.S.inst.geluid) ? w.S.inst.geluid : null;
    return g ? Math.max(0, Math.min(1, g[1])) * 0.75 : 0.6;
  }

  let ruisData = null;
  function voorRuis() {
    if (ruisData) return ruisData;
    ruisData = new Float32Array(96000);
    let x = 0x2F6E2B1;
    for (let i = 0; i < ruisData.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; ruisData[i] = ((x >>> 0) / 4294967296) * 2 - 1; }
    return ruisData;
  }
  if (typeof w.requestIdleCallback === 'function') w.requestIdleCallback(voorRuis, { timeout: 3000 });
  function ontgrendel() {
    if (!aanStand()) return null;
    const AC = w.AudioContext || w.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* niet overal */ }
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      uit = ctx.createGain();
      uit.gain.value = volume();
      uit.connect(comp); comp.connect(ctx.destination);
      // één ruisbuffer van 1 s; een vast zaad, zodat er geen Math.random in de tikroute zit. De getallen zelf staan al klaar
      // (in rust berekend, zie voorRuis): de eerste tik kopieert alleen, anders kost die tik een lang frame
      ruis = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      ruis.copyToChannel(voorRuis().subarray(0, ruis.length), 0);
      document.addEventListener('visibilitychange', () => {
        if (!ctx) return;
        if (document.hidden) { stop(); ctx.suspend().catch(() => {}); } else ctx.resume().catch(() => {});
      });
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  // spelklok → audiotijd (advies 08 §3.5): contextTime + (perf − performanceTime) / 1000 + één frame
  function audioOp(tPerf) {
    if (!ctx) return 0;
    let ts = null;
    try { ts = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null; } catch (e) { ts = null; }
    if (ts && ts.performanceTime > 0) return Math.max(ctx.currentTime, ts.contextTime + (tPerf - ts.performanceTime) / 1000 + 0.016);
    const nu = ctx.currentTime + (ctx.baseLatency || 0) + (ctx.outputLatency || 0);
    return Math.max(ctx.currentTime, nu + (tPerf - w.performance.now()) / 1000);
  }

  // ---------------------------------------------------------------- bouwstenen
  let bezig = '';                        // naam van het geluid dat nu stemmen maakt (voor stop(voorvoegsel))
  function stem(bron, g, t) {
    bron.naam = bezig; bron.begin = t;
    stemmen.push(bron);
    if (stemmen.length > 12) { const oud = stemmen.shift(); try { oud.stop(); } catch (e) { /* al klaar */ } }
    bron.onended = () => { const i = stemmen.indexOf(bron); if (i >= 0) stemmen.splice(i, 1); try { g.disconnect(); } catch (e) { /* weg */ } };
  }
  function toon(t, freq, duur, o) {
    o = o || {};
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.vorm || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.naar) osc.frequency.exponentialRampToValueAtTime(o.naar, t + (o.glij || duur));
    const s = (o.sterkte || 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(s, t + (o.aan || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duur);
    osc.connect(g); g.connect(uit);
    osc.start(t); osc.stop(t + duur + 0.02);
    stem(osc, g, t);
  }
  function geruis(t, duur, o) {
    o = o || {};
    const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    b.buffer = ruis;
    f.type = o.soort || 'bandpass'; f.frequency.setValueAtTime(o.freq || 2000, t); f.Q.value = o.q || 1;
    if (o.naar) f.frequency.exponentialRampToValueAtTime(o.naar, t + duur);
    const s = o.sterkte || 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(s, t + (o.aan || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duur);
    b.connect(f); f.connect(g); g.connect(uit);
    b.start(t, ((o.offset || 0) % 0.9)); b.stop(t + duur + 0.02);
    stem(b, g, t);
  }

  const KLANK = {
    fiche(t) { geruis(t, 0.06, { freq: 3800, q: 3, sterkte: 0.35 }); toon(t, 1900, 0.05, { vorm: 'triangle', sterkte: 0.08 }); },
    weg(t) { geruis(t, 0.05, { freq: 1600, q: 2, sterkte: 0.2 }); },
    draai(t) { geruis(t, 0.9, { soort: 'lowpass', freq: 500, sterkte: 0.12, aan: 0.15 }); },
    bal(t, o) { geruis(t, 0.035, { freq: 5200, q: 6, sterkte: 0.16 * ((o && o.sterkte) || 1), offset: t * 7 }); },
    klak(t) { geruis(t, 0.08, { freq: 2600, q: 4, sterkte: 0.4 }); toon(t, 820, 0.09, { vorm: 'triangle', sterkte: 0.1 }); },
    // een kaart over het vilt: kort papier dat van hoog naar laag veegt, met een zacht tikje bij het landen
    kaart(t, o) { const v = ((o && o.n) || 0) % 4; geruis(t, 0.07, { freq: 5200 - v * 300, naar: 1800, q: 1.4, sterkte: 0.16, offset: v * 0.13 }); geruis(t + 0.055, 0.03, { freq: 1300, q: 2, sterkte: 0.1 }); },
    // een kaart gaat open: een droog knipje van de rand
    omdraai(t) { geruis(t, 0.035, { freq: 3400, q: 2.5, sterkte: 0.2 }); toon(t, 1500, 0.025, { vorm: 'triangle', sterkte: 0.04 }); },
    terug(t) { toon(t, 520, 0.12, { vorm: 'sine', sterkte: 0.1 }); },
    fout(t) { toon(t, 220, 0.12, { vorm: 'square', sterkte: 0.05 }); },
    win(t, o) {
      const n = Math.max(1, Math.min(4, (o && o.n) || 2));
      const noten = [659, 784, 988, 1319];
      for (let i = 0; i < n; i++) toon(t + i * 0.08, noten[i], 0.32, { vorm: 'triangle', sterkte: 0.16 });
      geruis(t + 0.05, 0.25, { freq: 7000, q: 1, sterkte: 0.05 });
    },
    groot(t) {
      const noten = [523, 659, 784, 1047, 1319];
      noten.forEach((f, i) => toon(t + i * 0.09, f, 0.5, { vorm: 'triangle', sterkte: 0.15 }));
      toon(t + 0.45, 1568, 0.9, { vorm: 'sine', sterkte: 0.12 });
      geruis(t + 0.1, 0.8, { freq: 8000, q: 1, sterkte: 0.05 });
    }
  };
  const FEEST = new Set(['win', 'groot']);
  const VAST = new Set(Object.keys(KLANK));
  const BOUW = { toon: (t, f, d, o) => toon(t, f, d, o), geruis: (t, d, o) => geruis(t, d, o) };
  function klank(naam, fn) {
    if (typeof naam !== 'string' || typeof fn !== 'function' || VAST.has(naam)) return false;
    KLANK[naam] = (t, o) => fn(t, o || {}, BOUW);
    return true;
  }
  // dichtheid: begintijden per naam en van alles samen (audiotijd), om stapelen te voorkomen
  const recent = new Map();
  const alles = [];
  function teDruk(naam, t) {
    const r = recent.get(naam) || [];
    while (r.length && t - r[0] > 0.25) r.shift();
    while (alles.length && t - alles[0] > 0.1) alles.shift();
    if (r.length >= 4 || alles.length >= 8) return true;
    r.push(t); alles.push(t); recent.set(naam, r);
    return false;
  }

  function speel(naam, o) {
    o = o || {};
    if (!aanStand() || !KLANK[naam]) return false;
    if (!ontgrendel() || !uit) return false;
    const t = o.t != null ? o.t : ctx.currentTime;
    const vorig = laatst.get(naam);
    if (vorig != null && Math.abs(t - vorig) < 0.05) return false;
    if (FEEST.has(naam)) {
      if (!(o.x > 1)) { log.push({ naam, x: o.x, geweigerd: true }); return false; }
      log.push({ naam, x: o.x, t });
    } else if (teDruk(naam, t)) return false;
    laatst.set(naam, t);
    uit.gain.value = volume();
    bezig = naam;
    try { KLANK[naam](t, o); } catch (e) { OW.fout(e, 'geluid ' + naam); }
    bezig = '';
    return true;
  }

  function verwerk() {
    planner = 0;
    if (!wacht.length) return;
    const nu = w.performance.now();
    for (let i = wacht.length - 1; i >= 0; i--) {
      const x = wacht[i];
      if (x.tPerf - nu <= 100) { wacht.splice(i, 1); speel(x.naam, Object.assign({}, x.o, { t: audioOp(x.tPerf) })); }
    }
    if (wacht.length) planner = w.requestAnimationFrame(verwerk);
  }
  // op een tijdstip van de spelklok; de planner draait mee in rAF zolang er iets wacht (nooit setTimeout)
  function plan(naam, tPerf, o) {
    if (!aanStand()) return;
    wacht.push({ naam, tPerf, o: o || {} });
    if (!planner) planner = w.requestAnimationFrame(verwerk);
  }
  // meteen vastzetten op de audioklok voor een tijdstip van de spelklok (geen planner, dus geen rAF): voor geluiden waarvan
  // het moment al vaststaat (een kaart die over 300 ms landt, een rol die stopt); stop() haalt ze weer weg
  function op(naam, tPerf, o) {
    if (!aanStand() || !ontgrendel()) return false;
    return speel(naam, Object.assign({}, o, { t: audioOp(tPerf) }));
  }
  // de spellus mag de planner ook zelf aanroepen in zijn eigen frame
  function tik() { if (wacht.length) { if (planner) w.cancelAnimationFrame(planner); verwerk(); } }

  // stop(): alles weg. stop('sl.'): alleen wat met dat voorvoegsel nog moet komen (gepland of nog niet begonnen), zodat
  // overslaan in een spel geen klanken van later meer laat horen en wat al klinkt rustig uitklinkt
  function stop(voor) {
    if (voor) { for (let i = wacht.length - 1; i >= 0; i--) if (wacht[i].naam.startsWith(voor)) wacht.splice(i, 1); }
    else wacht.length = 0;
    if (!wacht.length && planner) { w.cancelAnimationFrame(planner); planner = 0; }
    if (!ctx) return;
    for (const s of stemmen.slice()) {
      if (voor && !(s.naam && s.naam.startsWith(voor) && s.begin > ctx.currentTime + 0.01)) continue;
      try { s.stop(); } catch (e) { /* al klaar */ }
    }
  }

  function feest(x, tPerf) {
    if (x > 1) {
      const naam = x >= 20 ? 'groot' : 'win';
      const n = x >= 5 ? 4 : x >= 2 ? 3 : 2;
      if (tPerf != null) plan(naam, tPerf, { x, n }); else speel(naam, { x, n });
      return naam;
    }
    if (tPerf != null) plan('terug', tPerf, {}); else speel('terug');
    return 'terug';
  }

  function aan(waarde) {
    const v = C.voorkeur ? C.voorkeur() : null;
    if (v) { if (waarde) delete v.stil; else v.stil = true; OW.na(); }
    if (!waarde) stop();
    else ontgrendel();
  }

  C.geluid = { speel, plan, op, tik, stop, feest, aan, klank, isAan: aanStand, ontgrendel, audioOp, log, FEEST };
})(globalThis);
