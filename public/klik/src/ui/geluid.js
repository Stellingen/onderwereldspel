/* ui/geluid.js (M2-23, ontwerp 03 §2.8, 07 §0 "Geluid", FEITEN §12 en besluit I): de ene geluidsmotor van het klikspel.
 *
 * Eén AudioContext, pas gemaakt bij de eerste aanraking (pointerdown, keydown of touchend), audiosessie `ambient` waar de
 * browser die kent. Alles wordt in code gemaakt: oscillatoren, één ruisbuffer van 1 s, filters, omhullenden en een korte
 * galm (een zelf berekende impulsrespons). Er wordt niets gedownload.
 *
 *   OW.geluid.speel(naam, opties)   speelt meteen, gepland op de audioklok (geen setTimeout). Geeft true als het klinkt.
 *                                   opties: { kanaal, toon (factor, 1 = gewoon), luid (0..1, standaard 1), over (s later
 *                                   op de audioklok), bij (een tijd op de audioklok), laatste (afteller),
 *                                   geld: bedrag (centen) met gewoon (de gewone buit, centen), of maat (0..1), of groot
 *                                   (= maat 1): een grote buit klinkt voller (meer munten, een zak, een ting),
 *                                   aantal (fiches), duur (rol, s), variatie (false = altijd precies gelijk) }
 *   OW.geluid.volume(kanaal, v)     kanaal 'hoofd', 'interface', 'spel', 'casino' of 'sfeer' ('meldingen' = 'interface');
 *                                   v van 0 tot 1. Zonder v: de huidige waarde.
 *   OW.geluid.aan(bool)             geluid aan of uit; zonder argument: staat het aan?
 *   OW.geluid.knop(klasse)          de knop in beeld (HTML); data-actie="geluid-wissel", werkt zichzelf bij
 *   OW.geluid.namen, OW.geluid.stand(), OW.geluid.stats
 *
 * Standaard aan, hoofdvolume 60% (besluit I). Onthouden per speler: de kanalen spel, casino en interface staan in
 * S.inst.geluid ([spel, casino, meldingen], gaat mee naar de server); aan/uit, hoofdvolume en sfeer in localStorage
 * `ow_geluid`, per straatnaam (voor het inloggen onder ''). Tabblad verborgen: de context gaat in suspend().
 * "Minder beweging" verandert aan het geluid niets.
 *
 * Nooit lawaai: hooguit 10 stemmen tegelijk (de oudste maakt snel plaats), hooguit 3 van hetzelfde geluid, hetzelfde
 * geluid binnen 25 ms telt één keer, herhalingen klinken iets zachter, elke stem krijgt een kleine variatie in toonhoogte
 * (±35 cent) en luidheid, en alles gaat door een compressor.
 */
(function (w) {
  'use strict';
  const OW = w.OW = w.OW || {};
  const doc = w.document;

  // ---------------------------------------------------------------- vaste waarden
  const KANALEN = ['interface', 'spel', 'casino', 'sfeer'];
  const S_PLEK = { spel: 0, casino: 1, interface: 2 };            // S.inst.geluid = [spel, casino, meldingen]
  const STANDAARD = { aan: true, hoofd: 0.6, interface: 0.6, spel: 0.6, casino: 0.6, sfeer: 0.6 };   // FEITEN §12: 60%
  const OPSLAG = 'ow_geluid';
  const MAX_STEMMEN = 10, MAX_ZELFDE = 3, MIN_AFSTAND = 0.025;
  const VOORUIT = 0.003;                                          // s na currentTime: binnen één frame

  // ---------------------------------------------------------------- instellingen
  let inst = Object.assign({}, STANDAARD);
  let geladenVoor = null;

  const klem = v => Math.min(1, Math.max(0, Number.isFinite(+v) ? +v : 0));
  const speler = () => (OW.opstart && OW.opstart.ik && OW.opstart.ik.straatnaam) || '';
  function leesLokaal() {
    try { const x = JSON.parse(w.localStorage.getItem(OPSLAG) || '{}'); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; }
  }
  function sInst() { return w.S && w.S.inst && Array.isArray(w.S.inst.geluid) ? w.S.inst.geluid : null; }

  // haalt de instellingen opnieuw op als de speler wisselde (opstartgegevens komen na dit bestand) of S veranderde
  function laad() {
    const wie = speler();
    if (geladenVoor !== wie) {
      const l = leesLokaal();
      inst = Object.assign({}, STANDAARD, l[''] || {}, wie ? l[wie] || {} : {});
      inst.aan = inst.aan !== false;
      for (const k of ['hoofd', ...KANALEN]) inst[k] = klem(inst[k]);
      geladenVoor = wie;
    }
    const s = sInst();
    if (s) for (const k in S_PLEK) if (Number.isFinite(+s[S_PLEK[k]])) inst[k] = klem(s[S_PLEK[k]]);
    return inst;
  }

  function bewaar(kanaal) {
    const wie = speler();
    const l = leesLokaal();
    l[wie] = { aan: inst.aan, hoofd: inst.hoofd, interface: inst.interface, spel: inst.spel, casino: inst.casino, sfeer: inst.sfeer };
    if (OW.bewaar && OW.bewaar.lokaal) OW.bewaar.lokaal(OPSLAG, l);   // kern/bewaar.js; vol of uit: dan alleen deze sessie
    const s = sInst();
    if (s && kanaal in S_PLEK && s[S_PLEK[kanaal]] !== inst[kanaal]) {
      s[S_PLEK[kanaal]] = inst[kanaal];
      if (OW.na) OW.na();
    }
  }

  // ---------------------------------------------------------------- de context en de vaste keten
  // stem → kanaal.droog → hoofd → compressor → uit;  stem → zend → kanaal.nat → galm → hoofd
  let c = null, hoofd = null, galm = null, ruisBuf = null;
  const kanaal = {};
  const stemmen = [];
  const laatst = {};
  const stats = { gespeeld: 0, overgeslagen: 0, verdrongen: 0, fouten: 0 };
  let rnd = Math.random;

  const verborgen = () => !!(doc && doc.hidden);
  const hoofdDoel = () => (inst.aan && !verborgen() ? inst.hoofd : 0);

  function maakRuis(ctx) {
    const n = Math.round(ctx.sampleRate);
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  // korte zaal: 0,7 s ruis die exponentieel uitsterft, in de hoogte gedempt, links en rechts verschillend.
  // galmKanaal rekent één kanaal; vulKeten doet dat per kanaal in een eigen taak (een kanaal kost ±30 ms bij 4 × trager).
  function galmKanaal(d, sr, duur) {
    const n = d.length;
    let laag = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      laag += (Math.random() * 2 - 1 - laag) * (0.55 - 0.4 * (t / duur));   // later = doffer
      d[i] = laag * Math.pow(1 - i / n, 2.2) * Math.exp(-t * 5.5) * (i < sr * 0.008 ? i / (sr * 0.008) : 1);
    }
  }
  function maakGalm(ctx, duur) {
    duur = duur || 0.7;
    const n = Math.round(ctx.sampleRate * duur);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let k = 0; k < 2; k++) galmKanaal(b.getChannelData(k), ctx.sampleRate, duur);
    return b;
  }

  function bouwKeten(ctx) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
    comp.connect(ctx.destination);
    const h = ctx.createGain();
    h.gain.value = hoofdDoel();
    h.connect(comp);
    const g = ctx.createConvolver();                               // de impulsrespons komt na het eerste beeld (vulKeten)
    const terug = ctx.createGain();
    terug.gain.value = 0.9;
    g.connect(terug); terug.connect(h);
    for (const k of KANALEN) {
      const droog = ctx.createGain(), nat = ctx.createGain();
      droog.gain.value = inst[k]; nat.gain.value = inst[k];
      droog.connect(h); nat.connect(g);
      kanaal[k] = { droog, nat };
    }
    return { h, g };
  }

  // Het zware deel van de keten (de ruisbuffer, de galm uitrekenen en aan de convolver geven: samen ±60 ms bij een 4 × trage
  // processor) gebeurt niet in de eerste aanraking zelf, maar in losse taken na het beeld dat die aanraking toont. Zo reageert
  // ook de eerste druk op een knop direct. Een geluid dat eerder klinkt, heeft nog geen galm en maakt de ruis zelf.
  const naBeeld = fn => (w.requestAnimationFrame ? w.requestAnimationFrame(() => setTimeout(fn, 0)) : setTimeout(fn, 0));
  let galmGepland = false;
  function vulKeten() {
    if (galmGepland || !c) return;
    galmGepland = true;
    const ctx = c;
    const rust = fn => (w.requestIdleCallback ? w.requestIdleCallback(fn, { timeout: 800 }) : naBeeld(fn));
    rust(() => {
      if (c !== ctx) return;
      try { if (!ruisBuf) ruisBuf = maakRuis(ctx); } catch (e) { stats.fouten++; }
      // per kanaal een eigen taak, daarna de buffer aan de convolver in nog een taak: geen lange taak (> 50 ms)
      const duur = 0.7, n = Math.round(ctx.sampleRate * duur);
      let b = null, k = 0;
      const stap = () => {
        if (c !== ctx || !galm) return;
        try {
          if (k < 2) {
            if (!b) b = ctx.createBuffer(2, n, ctx.sampleRate);
            galmKanaal(b.getChannelData(k++), ctx.sampleRate, duur);
            setTimeout(stap, 0);
          } else if (!galm.buffer) galm.buffer = b;
        } catch (e) { stats.fouten++; }
      };
      setTimeout(stap, 0);
    });
  }

  function zachtNaar(param, v) {
    if (!c) return;
    try { param.cancelScheduledValues(c.currentTime); param.setTargetAtTime(v, c.currentTime, 0.015); } catch (e) { param.value = v; }
  }
  function pasToe() {
    if (!c) return;
    zachtNaar(hoofd.gain, hoofdDoel());
    for (const k of KANALEN) {
      if (kanaal[k].droog.gain.value !== inst[k]) { zachtNaar(kanaal[k].droog.gain, inst[k]); zachtNaar(kanaal[k].nat.gain, inst[k]); }
    }
  }

  // eerste aanraking: context maken en starten (iOS wil resume() in de handler zelf).
  // Een nieuwe AudioContext kost bij een 4 × trage processor tot 30 ms. Kent de browser blijvende activering
  // (navigator.userActivation: na één aanraking mag de pagina geluid starten), dan maken we de context pas na het beeld
  // dat de aanraking toont, zodat ook de eerste druk direct zichtbaar reageert. Weigert de browser dat toch (de context
  // blijft geschorst), dan blijven de luisteraars staan en zet de volgende aanraking hem in de handler zelf aan.
  // Zonder userActivation (oudere Safari) gebeurt alles zoals vroeger in de handler.
  let contextGepland = false;
  let maakNu = null;                 // de geplande opbouw van de context (zolang contextGepland)
  // een geluid wacht: de geplande opbouw gaat direct na het volgende beeld, niet in rust
  function haast() {
    const m = maakNu;
    if (m) naBeeld(() => { if (maakNu === m) m(); });
  }
  function maakContext(AC) {
    try { if (w.navigator && w.navigator.audioSession) w.navigator.audioSession.type = 'ambient'; } catch (e) { /* onbekend */ }
    c = new AC({ latencyHint: 'interactive' });
    const k = bouwKeten(c);
    hoofd = k.h; galm = k.g;
    vulKeten();
  }
  function start() {
    if (c.state === 'suspended' && !verborgen()) {
      const p = c.resume();
      if (p && p.then) p.then(() => { if (c.state === 'running') { los(); speelWachtrij(); } }, () => {});
    }
    if (c.state === 'running') { los(); speelWachtrij(); }
  }

  // Het eerste geluid: de aanraking die het geluid vrijgeeft, plant de context na het beeld. Een geluid dat in dezelfde
  // aanraking (of kort erna) gevraagd wordt, wacht hier en klinkt zodra de context draait; de context wordt dan meteen na
  // het beeld gemaakt in plaats van in rust. Een geluid dat langer dan WACHT_MS moet wachten, klinkt niet meer (te laat).
  const WACHT_MS = 400;
  const wachtrij = [];
  const nuMs = () => w.performance.now();
  function speelWachtrij() {
    if (!wachtrij.length || !c || c.state !== 'running') return;
    const lijst = wachtrij.splice(0);
    const nu = nuMs();
    for (const x of lijst) {
      if (nu - x.op > WACHT_MS) { stats.overgeslagen++; continue; }
      speel(x.naam, x.o);
    }
  }
  function ontgrendel() {
    try {
      laad();
      if (!inst.aan) return;
      const AC = w.AudioContext || w.webkitAudioContext;
      if (!AC) return;
      if (!c) {
        const blijvend = w.navigator && w.navigator.userActivation && typeof w.requestAnimationFrame === 'function';
        if (blijvend) {
          if (contextGepland) return;
          contextGepland = true;
          maakNu = () => {
            if (!contextGepland) return;
            contextGepland = false; maakNu = null;
            try { laad(); if (c || !inst.aan) { wachtrij.length = 0; return; } maakContext(AC); start(); } catch (e) { stats.fouten++; }
          };
          // na het beeld en pas als de processor even vrij is (hooguit 250 ms later); wacht er een geluid, dan meteen na
          // het beeld (zie haast)
          const m = maakNu;
          naBeeld(() => { if (maakNu === m) { if (wachtrij.length || !w.requestIdleCallback) m(); else w.requestIdleCallback(m, { timeout: 250 }); } });
          return;
        }
        maakContext(AC);
      }
      start();
    } catch (e) { stats.fouten++; }
  }
  // keydown via de centrale toetsafhandeling (OW.toets, kern/actie.js); aanraken met eigen luisteraars
  const SOORTEN = ['pointerdown', 'touchend'];
  let toetsWeg = null;
  function vast() {
    if (doc) for (const s of SOORTEN) doc.addEventListener(s, ontgrendel, { capture: true, passive: true });
    if (OW && OW.toets && !toetsWeg) toetsWeg = OW.toets(ontgrendel);
  }
  function los() {
    if (doc) for (const s of SOORTEN) doc.removeEventListener(s, ontgrendel, { capture: true });
    if (toetsWeg) { toetsWeg(); toetsWeg = null; }
  }
  vast();

  if (doc) doc.addEventListener('visibilitychange', () => {
    if (!c) return;
    if (verborgen()) { hoofd.gain.value = 0; stopAlles(); try { c.suspend(); } catch (e) { /* al dicht */ } }
    else if (inst.aan) { try { c.resume(); } catch (e) { /* later */ } pasToe(); }
  });

  // ---------------------------------------------------------------- bouwstenen
  // omhulling: 0 → piek in a seconden (lineair), dan exponentieel weg in d seconden
  function omhul(p, t, a, piek, d) {
    // de beginwaarde van een GainNode is 1: valt t tussen twee samples, dan speelt de bron één sample op volle sterkte
    // voordat de omhulling begint (een tik, bij ruis tot piek 0,98). Dus eerst stil.
    p.value = 0;
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(piek, t + a);
    p.exponentialRampToValueAtTime(0.0001, t + a + d);
    return t + a + d;
  }

  // een toon: oscillator (eventueel glijdend) → filter (eventueel met eigen omhulling) → versterker met omhulling
  function toon(x, o) {
    const ctx = x.c, t = o.t;
    const osc = ctx.createOscillator();
    osc.type = o.vorm || 'sine';
    const f = o.f * x.r;
    osc.frequency.setValueAtTime(f, t);
    if (o.naar) osc.frequency.exponentialRampToValueAtTime(o.naar * x.r, t + (o.glijd || 0.05));
    if (o.cent) osc.detune.setValueAtTime(o.cent, t);
    const g = ctx.createGain();
    const eind = omhul(g.gain, t, o.a || 0.004, (o.g || 0.2) * x.luid, o.d || 0.2);
    let bron = osc;
    if (o.filter) {
      const fl = ctx.createBiquadFilter();
      fl.type = o.filter;
      fl.Q.value = o.q || 0.7;
      fl.frequency.setValueAtTime(o.ff * x.r, t);
      if (o.ffNaar) fl.frequency.exponentialRampToValueAtTime(o.ffNaar * x.r, t + (o.ffTijd || 0.1));
      osc.connect(fl); bron = fl;
    }
    bron.connect(g); g.connect(x.uit);
    osc.start(t); osc.stop(eind + 0.02);
    x.bron(osc, eind);
    return osc;
  }

  // ruis door een filter, met omhulling; elke keer een ander stuk van de buffer
  function ruis(x, o) {
    const ctx = x.c, t = o.t;
    const b = ctx.createBufferSource();
    if (!ruisBuf || ruisBuf.sampleRate !== ctx.sampleRate) ruisBuf = maakRuis(ctx);   // nog voor vulKeten: dan nu
    b.buffer = ruisBuf; b.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = o.filter || 'bandpass';
    fl.Q.value = o.q || 1;
    fl.frequency.setValueAtTime(o.f * x.r, t);
    if (o.naar) fl.frequency.exponentialRampToValueAtTime(o.naar * x.r, t + (o.glijd || o.d || 0.1));
    const g = ctx.createGain();
    const eind = omhul(g.gain, t, o.a || 0.001, (o.g || 0.2) * x.luid, o.d || 0.05);
    b.connect(fl); fl.connect(g); g.connect(x.uit);
    b.start(t, rnd() * 0.9); b.stop(eind + 0.02);
    x.bron(b, eind);
  }

  // een bel of munt: een paar niet-harmonische boventonen die elk sneller uitsterven dan de grondtoon
  const MUNT = [[1, 1], [2.32, 0.55], [4.25, 0.3], [6.63, 0.16]];
  const KLOK = [[1, 1], [2, 0.32], [3.01, 0.14], [4.17, 0.08]];
  function bel(x, o) {
    for (const [m, l] of (o.delen || KLOK)) {
      if (o.f * m * x.r > 15000) continue;                                 // boven het hoorbare niets aanmaken
      toon(x, { t: o.t, f: o.f * m, a: o.a || 0.002, d: (o.d || 0.3) / Math.sqrt(m), g: (o.g || 0.1) * l, filter: o.filter, ff: o.ff, q: o.q });
    }
  }

  // koperachtig: twee licht verstemde zaagtanden door een laagdoorlaat die opengaat en weer wat sluit
  function koper(x, o) {
    const oscs = [];
    for (const cent of [-7, 7]) {
      oscs.push(toon(x, { t: o.t, f: o.f, vorm: 'sawtooth', cent, a: o.a || 0.025, d: o.d, g: o.g / 2, filter: 'lowpass', q: 1.2,
        ff: o.f * 1.2, ffNaar: o.f * (o.helder || 5), ffTijd: 0.06 }));
    }
    oscs.push(toon(x, { t: o.t, f: o.f / 2, a: 0.03, d: o.d, g: o.g * 0.35 }));        // body
    return oscs;
  }

  // hoe groot geld klinkt (0..1): maat zelf, groot = 1, of uit het bedrag (centen). Met gewoon (de gewone buit van deze
  // klus) telt de verhouding: de helft 0, gewoon 1/3, dubbel 2/3, vier keer 1. Zonder: € 1 → 0, € 100 → 0,4, € 100.000 → 1
  function geldMaat(o) {
    if (o.maat !== undefined && Number.isFinite(+o.maat)) return klem(+o.maat);
    if (o.groot) return 1;
    const b = +o.bedrag;
    if (!(b > 0)) return 0;
    if (+o.gewoon > 0) return klem((Math.log2(b / +o.gewoon) + 1) / 3);
    return klem(Math.log10(b / 100) / 5);
  }

  // ---------------------------------------------------------------- de geluiden
  // elke functie krijgt x = { c, t, r (toonfactor), luid, uit, o (opties), bron(node, eind) } en tekent op de audioklok
  const KLANKEN = {
    klik: { kanaal: 'interface', galm: 0.06, maak(x) {
      const t = x.t;
      ruis(x, { t, f: 3800, q: 1.4, d: 0.018, g: 0.22 });
      toon(x, { t, f: 1850, naar: 1250, glijd: 0.03, a: 0.001, d: 0.035, g: 0.16 });
      toon(x, { t, f: 620, vorm: 'triangle', a: 0.001, d: 0.025, g: 0.07 });
    } },

    bevestiging: { kanaal: 'interface', galm: 0.22, maak(x) {
      const t = x.t;
      ruis(x, { t, f: 7000, filter: 'highpass', d: 0.01, g: 0.04 });
      [[784, 0], [1175, 0.075]].forEach(([f, na]) => {
        bel(x, { t: t + na, f, d: 0.5, g: 0.2, delen: KLOK });
        toon(x, { t: t + na, f, vorm: 'triangle', a: 0.003, d: 0.12, g: 0.05, filter: 'lowpass', ff: 3000 });
      });
    } },

    fout: { kanaal: 'interface', galm: 0.1, maak(x) {
      [[233, 0], [196, 0.11]].forEach(([f, na]) => {
        const t = x.t + na;
        toon(x, { t, f, vorm: 'sawtooth', a: 0.006, d: 0.13, g: 0.2, filter: 'lowpass', q: 2, ff: 1100, ffNaar: 300, ffTijd: 0.12 });
        toon(x, { t, f: f / 2, a: 0.006, d: 0.12, g: 0.14 });
      });
    } },

    'geld-erbij': { kanaal: 'spel', galm: 0.18, maak(x) {
      // munten die op elkaar vallen. Hoe groter de buit, hoe meer munten (2 tot 10), hoe dichter ze op het eind op elkaar
      // komen, met een zware zak eronder en daarna een heldere ting (vanaf maat 0,55) en een tweede erboven (vanaf 0,85)
      const m = geldMaat(x.o);
      const n = Math.round(2 + m * 8), span = 0.06 + 0.3 * m;
      for (let i = 0; i < n; i++) {
        const t = x.t + (n > 1 ? span * (1 - Math.pow(1 - i / (n - 1), 1.7)) : 0);
        const f = 2400 + rnd() * 800;
        ruis(x, { t, f: 7500, filter: 'highpass', d: 0.008, g: 0.1 });
        bel(x, { t, f, d: 0.2, g: (0.12 - 0.03 * m) * (1 - 0.4 * i / n), delen: MUNT });
      }
      if (m >= 0.4) toon(x, { t: x.t, f: 150, naar: 70, glijd: 0.12, a: 0.004, d: 0.16, g: 0.12 + 0.1 * m });
      if (m >= 0.55) {
        const t = x.t + span + 0.03;
        bel(x, { t, f: 1319, d: 0.45 + 0.3 * m, g: 0.1, delen: KLOK });
        if (m >= 0.85) {
          bel(x, { t: t + 0.06, f: 1760, d: 0.8, g: 0.09, delen: KLOK });
          ruis(x, { t, f: 9000, filter: 'highpass', a: 0.02, d: 0.35, g: 0.025 });
        }
      }
    } },

    'geld-eraf': { kanaal: 'spel', galm: 0.15, maak(x) {
      const t = x.t;
      bel(x, { t, f: 1400, d: 0.22, g: 0.1, delen: MUNT, filter: 'lowpass', ff: 2600 });
      bel(x, { t: t + 0.09, f: 1050, d: 0.25, g: 0.09, delen: MUNT, filter: 'lowpass', ff: 2000 });
      ruis(x, { t, f: 1800, naar: 450, glijd: 0.28, q: 0.9, a: 0.03, d: 0.26, g: 0.07 });
    } },

    'rang-omhoog': { kanaal: 'spel', galm: 0.35, maak(x) {
      const t = x.t;
      // C5 E5 G5 en dan C6 die blijft hangen, met een warme grond en wat glitters erboven
      koper(x, { t, f: 523.25, d: 0.22, g: 0.13 });
      koper(x, { t: t + 0.12, f: 659.25, d: 0.22, g: 0.13 });
      koper(x, { t: t + 0.24, f: 783.99, d: 0.26, g: 0.14 });
      const top = t + 0.38;
      const lang = koper(x, { t: top, f: 1046.5, a: 0.03, d: 1.15, g: 0.15, helder: 4 });
      const lfo = x.c.createOscillator(), diep = x.c.createGain();
      lfo.frequency.value = 5.5; diep.gain.setValueAtTime(0, top); diep.gain.linearRampToValueAtTime(5, top + 0.5);
      lfo.connect(diep);
      for (const o of lang) diep.connect(o.detune);              // vibrato op de laatste noot
      lfo.start(top); lfo.stop(top + 1.2); x.bron(lfo, top + 1.2);
      toon(x, { t: top, f: 261.63, a: 0.08, d: 1.1, g: 0.08 });
      toon(x, { t: top, f: 392, a: 0.1, d: 1.0, g: 0.05 });
      for (let i = 0; i < 6; i++) bel(x, { t: top + 0.05 + i * 0.13 + rnd() * 0.05, f: 2093 * (1 + rnd()), d: 0.3, g: 0.025 });
    } },

    afteller: { kanaal: 'spel', galm: 0.12, maak(x) {
      const t = x.t;
      if (x.o.laatste) {
        bel(x, { t, f: 1568, d: 0.6, g: 0.18, delen: KLOK });
        toon(x, { t, f: 784, a: 0.002, d: 0.3, g: 0.08 });
      }
      toon(x, { t, f: 1050, naar: 880, glijd: 0.02, a: 0.001, d: 0.07, g: 0.2 });
      ruis(x, { t, f: 1600, q: 3, d: 0.02, g: 0.1 });
    } },

    'slot-open': { kanaal: 'spel', galm: 0.12, maak(x) {
      const t = x.t;
      ruis(x, { t, f: 2600, q: 5, d: 0.012, g: 0.26 });
      ruis(x, { t: t + 0.055, f: 3300, q: 5, d: 0.014, g: 0.22 });
      toon(x, { t: t + 0.06, f: 150, naar: 70, glijd: 0.08, a: 0.002, d: 0.13, g: 0.3 });
      ruis(x, { t: t + 0.06, f: 420, filter: 'lowpass', d: 0.05, g: 0.14 });
      bel(x, { t: t + 0.12, f: 1760, d: 0.35, g: 0.07, delen: KLOK });
    } },

    sirene: { kanaal: 'spel', galm: 0.3, maak(x) {
      // tweetonig hoog-laag, twee keer, met wat afstand door de galm
      const t = x.t, stap = 0.15, hoog = 988 * x.r, laag = 740 * x.r;
      for (const vorm of ['sawtooth', 'square']) {
        const osc = x.c.createOscillator();
        osc.type = vorm;
        if (vorm === 'square') osc.detune.value = 8;
        osc.frequency.setValueAtTime(hoog, t);
        for (let i = 1; i < 4; i++) {
          const f = i % 2 ? laag : hoog;
          osc.frequency.setValueAtTime(i % 2 ? hoog : laag, t + i * stap - 0.02);
          osc.frequency.exponentialRampToValueAtTime(f, t + i * stap);
        }
        const fl = x.c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 2200; fl.Q.value = 0.7;
        const g = x.c.createGain();
        g.gain.value = 0;                                          // zie omhul: geen tik vóór het begin
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime((vorm === 'square' ? 0.035 : 0.07) * x.luid, t + 0.03);
        g.gain.setValueAtTime((vorm === 'square' ? 0.035 : 0.07) * x.luid, t + 4 * stap - 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 4 * stap + 0.06);
        osc.connect(fl); fl.connect(g); g.connect(x.uit);
        osc.start(t); osc.stop(t + 4 * stap + 0.08);
        x.bron(osc, t + 4 * stap + 0.08);
      }
    } },

    kaart: { kanaal: 'casino', galm: 0.08, maak(x) {
      const t = x.t;
      ruis(x, { t, f: 2200, naar: 5000, glijd: 0.06, q: 1.1, a: 0.004, d: 0.06, g: 0.3 });
      ruis(x, { t: t + 0.05, f: 3000, filter: 'highpass', d: 0.006, g: 0.14 });
      toon(x, { t: t + 0.055, f: 180, a: 0.002, d: 0.03, g: 0.06 });
    } },

    fiche: { kanaal: 'casino', galm: 0.08, maak(x) {
      const n = Math.max(1, Math.min(6, (x.o.aantal | 0) || 2));
      for (let i = 0; i < n; i++) {
        const t = x.t + i * (0.035 + rnd() * 0.015), l = i ? 0.6 : 1, k = 1 - i * 0.02;
        ruis(x, { t, f: 4200 * k, q: 6, d: 0.015, g: 0.3 * l });
        toon(x, { t, f: 3150 * k, a: 0.001, d: 0.04, g: 0.08 * l });
        toon(x, { t, f: 4730 * k, a: 0.001, d: 0.03, g: 0.05 * l });
        toon(x, { t, f: 6100 * k, a: 0.001, d: 0.02, g: 0.03 * l });
      }
    } },

    rol: { kanaal: 'casino', galm: 0.12, maak(x) {
      // een bal of dobbelsteen die uitrolt: tikken die steeds verder uit elkaar komen, met een laag gerommel eronder
      const duur = Math.min(3, Math.max(0.3, +x.o.duur || 0.9));
      ruis(x, { t: x.t, f: 380, filter: 'lowpass', q: 0.8, a: 0.05, d: duur, g: 0.3 });
      let na = 0, i = 0;
      while (na < duur - 0.05 && i < 40) {
        const deel = na / duur, t = x.t + na, l = 1 - deel * 0.7;
        ruis(x, { t, f: 2600 + rnd() * 1600, q: 3, d: 0.014, g: 0.34 * l });
        toon(x, { t, f: 2000 + rnd() * 1000, a: 0.001, d: 0.022, g: 0.06 * l });
        na += 0.035 + 0.08 * deel * deel + rnd() * 0.01;
        i++;
      }
    } }
  };

  // namen uit ontwerp 03 §2.8 en 07, en schrijfwijzen met een punt
  const ANDERS = {
    'geld.klein': ['geld-erbij', {}], 'geld.groot': ['geld-erbij', { groot: true }],
    'klus.gelukt': ['bevestiging', {}], 'klus.mislukt': ['fout', {}], 'ui.fout': ['fout', {}], klaar: ['bevestiging', {}],
    'rang.promotie': ['rang-omhoog', {}], 'politie.sirene': ['sirene', {}], 'casino.terug': ['fiche', { aantal: 1, luid: 0.6 }]
  };
  function zoek(naam) {
    naam = String(naam || '');
    if (KLANKEN[naam]) return [naam, null];
    if (ANDERS[naam]) return ANDERS[naam];
    const n = naam.replace(/[.\s_]/g, '-');
    return KLANKEN[n] ? [n, null] : null;
  }

  // ---------------------------------------------------------------- stemmen
  function ruim(nu) {
    for (let i = stemmen.length - 1; i >= 0; i--) if (stemmen[i].eind <= nu) { koppelLos(stemmen[i]); stemmen.splice(i, 1); }
  }
  function koppelLos(s) { try { s.g.disconnect(); } catch (e) { /* al los */ } }
  function verdring(s) {
    const nu = c.currentTime;
    try { s.g.gain.cancelScheduledValues(nu); s.g.gain.setValueAtTime(s.g.gain.value, nu); s.g.gain.linearRampToValueAtTime(0, nu + 0.02); } catch (e) { /* stil */ }
    for (const b of s.bronnen) { try { b.stop(nu + 0.03); } catch (e) { /* al gestopt */ } }
    s.eind = nu + 0.03;
    stats.verdrongen++;
  }
  function stopAlles() { for (const s of stemmen) { for (const b of s.bronnen) { try { b.stop(); } catch (e) { /* al */ } } koppelLos(s); } stemmen.length = 0; }

  // bouw één stem in ctx naar 'droog' (en 'nat' voor de galm); gebruikt door speel() en door de test met OfflineAudioContext
  function bouwStem(ctx, naam, o, droog, nat, t, r, luid) {
    const k = KLANKEN[naam];
    const g = ctx.createGain();
    g.gain.value = 1;
    let uit = g;
    if (ctx.createStereoPanner && o.variatie !== false && k.kanaal === 'casino') {
      const p = ctx.createStereoPanner(); p.pan.value = (rnd() - 0.5) * 0.3; p.connect(g); uit = p;
    }
    g.connect(droog);
    if (nat && k.galm) { const z = ctx.createGain(); z.gain.value = k.galm; g.connect(z); z.connect(nat); }
    const s = { naam, g, bronnen: [], eind: t };
    const x = { c: ctx, t, r, luid, uit, o, bron(node, eind) { s.bronnen.push(node); if (eind > s.eind) s.eind = eind; } };
    k.maak(x);
    return s;
  }

  function speel(naam, opties) {
    try {
      const o = Object.assign({}, opties || {});
      const z = zoek(naam);
      if (!z) { stats.fouten++; return false; }
      if (z[1]) for (const k in z[1]) if (!(k in o)) o[k] = z[1][k];
      naam = z[0];
      laad();
      const kn = KANALEN.includes(o.kanaal) ? o.kanaal : o.kanaal === 'meldingen' ? 'interface' : KLANKEN[naam].kanaal;
      if (!inst.aan || verborgen() || !(inst[kn] > 0) || !(inst.hoofd > 0)) { stats.overgeslagen++; return false; }
      if (!c || c.state === 'closed' || (c.state === 'suspended' && wachtrij.length)) {
        // nog geen context, maar de aanraking die hem maakt is er al (pointerdown of keydown gaat voor de klik): dit geluid
        // wacht tot de context draait
        if ((contextGepland || (c && c.state === 'suspended')) && wachtrij.length < 4 && !Number.isFinite(o.bij)) {
          wachtrij.push({ naam, o, op: nuMs() });
          haast();
          return true;
        }
        stats.overgeslagen++; return false;
      }
      pasToe();
      const nu = c.currentTime;
      ruim(nu);
      const t = Number.isFinite(o.bij) ? Math.max(nu, o.bij) : nu + VOORUIT + Math.max(0, +o.over || 0);
      if (laatst[naam] !== undefined && Math.abs(t - laatst[naam]) < MIN_AFSTAND) { stats.overgeslagen++; return false; }
      const zelfde = stemmen.filter(s => s.naam === naam && s.eind > nu);
      if (zelfde.length >= MAX_ZELFDE) verdring(zelfde[0]);
      const levend = stemmen.filter(s => s.eind > nu + 0.03);
      if (levend.length >= MAX_STEMMEN) verdring(levend[0]);
      const vari = o.variatie !== false;
      const r = (+o.toon > 0 ? +o.toon : 1) * (vari ? Math.pow(2, (rnd() - 0.5) * 70 / 1200) : 1);
      const luid = klem(o.luid === undefined ? 1 : o.luid) * (vari ? 0.92 + rnd() * 0.08 : 1) / (1 + 0.25 * zelfde.length);
      const s = bouwStem(c, naam, o, kanaal[kn].droog, kanaal[kn].nat, t, r, luid);
      laatst[naam] = t;
      stemmen.push(s);
      stats.gespeeld++;
      return true;
    } catch (e) { stats.fouten++; if (OW.fout && stats.fouten < 3) OW.fout(e, 'geluid'); return false; }
  }

  // ---------------------------------------------------------------- volume en aan/uit
  function volume(k, v) {
    laad();
    if (k === 'meldingen') k = 'interface';
    if (k !== 'hoofd' && !KANALEN.includes(k)) return null;
    if (v === undefined) return inst[k];
    inst[k] = klem(v);
    bewaar(k);
    pasToe();
    return inst[k];
  }

  function aan(b) {
    laad();
    if (b === undefined) return inst.aan;
    inst.aan = !!b;
    bewaar();
    if (inst.aan) ontgrendel();
    else if (c) stopAlles();
    pasToe();
    knoppenBijwerken();
    return inst.aan;
  }

  // ---------------------------------------------------------------- de knop in beeld
  const titel = () => (inst.aan ? 'Geluid staat aan' : 'Geluid staat uit');
  function knop(klasse) {
    laad();
    const h = OW.h || ((d, ...v) => d.reduce((s, x, i) => s + x + (i < v.length ? v[i] : ''), ''));
    return h`<button type="button" class="${klasse || 'knop knop--ico'} geluid-knop" data-actie="geluid-wissel" data-geluid-knop aria-pressed="${inst.aan ? 'true' : 'false'}" title="${titel()}"><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-${inst.aan ? 'geluid' : 'geluid-uit'}"/></svg><span class="vh">Geluid</span></button>`;
  }
  function knoppenBijwerken() {
    if (!doc || !doc.querySelectorAll) return;
    laad();
    for (const el of doc.querySelectorAll('[data-geluid-knop]')) {
      el.setAttribute('aria-pressed', inst.aan ? 'true' : 'false');
      el.setAttribute('title', titel());
      const u = el.querySelector('use');
      if (u) u.setAttribute('href', '#i-' + (inst.aan ? 'geluid' : 'geluid-uit'));
    }
  }
  if (OW.actie) OW.actie('geluid-wissel', () => { aan(!aan()); if (inst.aan) speel('bevestiging'); });
  // de opstartgegevens (wie speelt) komen pas na dit bestand
  if (doc && doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', knoppenBijwerken);
  else if (w.requestAnimationFrame) w.requestAnimationFrame(knoppenBijwerken);

  OW.geluid = {
    speel, volume, aan, knop,
    namen: Object.keys(KLANKEN),
    stats,
    stand() { laad(); return Object.assign({}, inst, { context: c ? c.state : 'geen', stemmen: stemmen.filter(s => c && s.eind > c.currentTime + 0.03).length }); },
    // voor tests: een geluid los opbouwen in een eigen (offline) context, en het toeval vastzetten
    _intern: {
      KLANKEN, MAX_STEMMEN, STANDAARD, geldMaat,
      bouw(ctx, naam, o) {
        const vorige = ruisBuf; ruisBuf = maakRuis(ctx);
        const nat = ctx.createConvolver(); nat.buffer = maakGalm(ctx); nat.connect(ctx.destination);
        try { return bouwStem(ctx, naam, o || {}, ctx.destination, nat, 0, 1, 1); } finally { ruisBuf = vorige; }
      },
      toeval(f) { rnd = f || Math.random; },
      context: () => c,
      knopen: () => ({ hoofd, galm, kanaal }),
      levend: naam => stemmen.filter(s => s.naam === naam && c && s.eind > c.currentTime + 0.03).length
    }
  };
})(globalThis);
