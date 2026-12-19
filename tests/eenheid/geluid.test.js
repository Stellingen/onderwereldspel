'use strict';
// M2-23: de geluidsmotor (public/klik/src/ui/geluid.js) met een nep-AudioContext, zonder browser.
//  1. vóór de eerste aanraking is er geen context en speelt niets; daarna één context, audiosessie ambient;
//  2. elke naam (en de namen uit ontwerp 03/07) speelt zonder fout, start binnen één frame op de audioklok, alle
//     frequenties en omhullenden zijn geldig;
//  3. volumes: hoofd 60% standaard, kanalen kloppen met S.inst.geluid, per speler onthouden, begrensd op 0..1;
//  4. geluid uit, kanaal op 0 of tabblad verborgen: er speelt niets en er worden geen knopen gemaakt;
//  5. nooit lawaai: hooguit 10 stemmen, hooguit 3 dezelfde, niet twee keer hetzelfde binnen 25 ms, variatie in toonhoogte.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');
const OW_JS = fs.readFileSync(path.join(ROOT, 'public', 'klik', 'src', 'kern', 'ow.js'), 'utf8');
const GELUID_JS = fs.readFileSync(path.join(ROOT, 'public', 'klik', 'src', 'ui', 'geluid.js'), 'utf8');

// ---------------------------------------------------------------- nep-Web Audio
class Param {
  constructor(v) { this.value = v; this.log = []; }
  check(v, t) { assert.ok(Number.isFinite(v) && Number.isFinite(t) && t >= 0, `ongeldige automatisering ${v} op ${t}`); }
  setValueAtTime(v, t) { this.check(v, t); this.log.push(['zet', v, t]); this.value = v; return this; }
  linearRampToValueAtTime(v, t) { this.check(v, t); this.log.push(['lin', v, t]); this.value = v; return this; }
  exponentialRampToValueAtTime(v, t) {
    this.check(v, t);
    if (!(v > 0)) throw new RangeError('exponentialRamp naar ' + v);
    this.log.push(['exp', v, t]); this.value = v; return this;
  }
  setTargetAtTime(v, t, tau) { this.check(v, t); assert.ok(tau > 0); this.log.push(['doel', v, t]); this.value = v; return this; }
  cancelScheduledValues() { return this; }
}
class Knoop {
  constructor(ctx, soort) { this.ctx = ctx; this.soort = soort; this.uit = []; ctx.knopen.push(this); }
  connect(d) { assert.ok(d, 'connect zonder doel'); this.uit.push(d); return d; }
  disconnect() { this.uit = []; }
}
class Bron extends Knoop {
  start(t) { assert.ok(Number.isFinite(t), 'start zonder tijd'); this.begin = t; this.ctx.starts.push(t); }
  stop(t) { this.eind = t === undefined ? this.ctx.currentTime : t; }
}
function maakNepContext(teller) {
  return class NepContext {
    constructor(o) {
      teller.push(this);
      this.opties = o; this.state = 'suspended'; this.currentTime = 0.5; this.sampleRate = 48000;
      this.knopen = []; this.starts = []; this.destination = { soort: 'uit' };
      this.geschorst = 0;
    }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; this.geschorst++; return Promise.resolve(); }
    createGain() { const n = new Knoop(this, 'gain'); n.gain = new Param(1); return n; }
    createOscillator() { const n = new Bron(this, 'osc'); n.type = 'sine'; n.frequency = new Param(440); n.detune = new Param(0); return n; }
    createBufferSource() { const n = new Bron(this, 'buf'); n.detune = new Param(0); n.playbackRate = new Param(1); return n; }
    createBiquadFilter() { const n = new Knoop(this, 'filter'); n.type = 'lowpass'; n.frequency = new Param(350); n.Q = new Param(1); n.gain = new Param(0); return n; }
    createConvolver() { return new Knoop(this, 'galm'); }
    createStereoPanner() { const n = new Knoop(this, 'pan'); n.pan = new Param(0); return n; }
    createDynamicsCompressor() {
      const n = new Knoop(this, 'comp');
      for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new Param(0);
      return n;
    }
    createBuffer(kanalen, lengte, sr) {
      const data = Array.from({ length: kanalen }, () => new Float32Array(lengte));
      return { numberOfChannels: kanalen, length: lengte, sampleRate: sr, getChannelData: k => data[k] };
    }
  };
}

// ---------------------------------------------------------------- een venster zonder browser
function venster({ opslag = {}, straatnaam = 'Tester', stand = true } = {}) {
  const luister = {};
  const document = {
    hidden: false, readyState: 'complete',
    addEventListener(s, f) { (luister[s] = luister[s] || new Set()).add(f); },
    removeEventListener(s, f) { if (luister[s]) luister[s].delete(f); },
    getElementById: () => null,
    querySelectorAll: () => []
  };
  const contexten = [];
  const acties = {};
  const w = {
    document, console,
    navigator: { audioSession: { type: 'auto' } },
    localStorage: {
      getItem: k => (k in opslag ? opslag[k] : null),
      setItem: (k, v) => { opslag[k] = String(v); },
      removeItem: k => { delete opslag[k]; }
    },
    addEventListener() {},
    requestAnimationFrame: () => 0,
    setTimeout, clearTimeout, Promise, Math, JSON, Object, Array, Number, String, Set, Map, Float32Array
  };
  w.AudioContext = maakNepContext(contexten);
  w.globalThis = w;
  vm.createContext(w);
  vm.runInContext(OW_JS, w);
  w.OW.actie = (naam, fn) => { acties[naam] = fn; };
  w.OW.na = () => { w.na = (w.na || 0) + 1; };
  // de kern: localStorage alleen via OW.bewaar.lokaal, toetsen via OW.toets (één luisteraar, kern/actie.js)
  w.OW.bewaar = { lokaal: (k, v) => { if (v == null) w.localStorage.removeItem(k); else w.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } };
  w.OW.toets = f => { document.addEventListener('keydown', f); return () => document.removeEventListener('keydown', f); };
  w.OW.opstart = { ik: { straatnaam } };
  if (stand) w.S = { inst: { geluid: [1, 0.8, 0.6] } };
  vm.runInContext(GELUID_JS, w);
  const G = w.OW.geluid;
  const vuur = (s, e) => { for (const f of [...(luister[s] || [])]) f(e || {}); };
  return { w, G, document, contexten, acties, opslag, vuur, ctx: () => contexten[0] };
}
const tik = v => v.vuur('pointerdown');
const osc = ctx => ctx.knopen.filter(k => k.soort === 'osc' || k.soort === 'buf');

// ---------------------------------------------------------------- 1. pas na de eerste aanraking
test('geen context en geen geluid voor de eerste aanraking; daarna één context', () => {
  const v = venster();
  assert.equal(v.G.speel('klik'), false);
  assert.equal(v.contexten.length, 0, 'geen AudioContext voor de aanraking');
  tik(v);
  assert.equal(v.contexten.length, 1);
  assert.equal(v.ctx().state, 'running');
  assert.equal(v.ctx().opties.latencyHint, 'interactive');
  assert.equal(v.w.navigator.audioSession.type, 'ambient');
  v.vuur('keydown'); tik(v);
  assert.equal(v.contexten.length, 1, 'nooit een tweede context');
  assert.equal(v.G.stand().context, 'running');
});

// ---------------------------------------------------------------- 2. elke naam speelt
test('elke naam speelt zonder fout, op de audioklok binnen één frame', () => {
  const v = venster();
  tik(v);
  const ctx = v.ctx();
  const namen = v.G.namen;
  for (const n of ['klik', 'bevestiging', 'fout', 'geld-erbij', 'geld-eraf', 'rang-omhoog', 'afteller', 'slot-open', 'sirene', 'kaart', 'fiche', 'rol']) {
    assert.ok(namen.includes(n), 'naam ontbreekt: ' + n);
  }
  const proeven = namen.map(n => [n, {}]).concat([
    ['geld-erbij', { groot: true }], ['geld-erbij', { bedrag: 3100, gewoon: 5000 }], ['geld-erbij', { bedrag: 9e7 }], ['geld-erbij', { maat: 0.6 }],
    ['afteller', { laatste: true }], ['fiche', { aantal: 5 }], ['rol', { duur: 2 }],
    ['geld.klein'], ['geld.groot'], ['klus.gelukt'], ['klus.mislukt'], ['rang.promotie'], ['politie.sirene'], ['ui.fout'],
    ['klaar'], ['casino.terug'], ['geld.erbij'], ['slot open'], ['klik', { kanaal: 'sfeer' }], ['klik', { kanaal: 'meldingen' }]
  ]);
  for (const [n, o] of proeven) {
    ctx.currentTime += 5;                       // ver uit elkaar: niets wordt overgeslagen
    const voor = ctx.starts.length;
    assert.equal(v.G.speel(n, o), true, `${n} speelt`);
    const starts = ctx.starts.slice(voor);
    assert.ok(starts.length > 0, `${n} maakt geluid`);
    const eerste = Math.min(...starts);
    assert.ok(eerste >= ctx.currentTime && eerste - ctx.currentTime <= 1 / 60, `${n} begint binnen één frame (${eerste - ctx.currentTime} s)`);
  }
  for (const k of ctx.knopen) {
    if (k.frequency) for (const [, f] of k.frequency.log) assert.ok(f >= 20 && f <= 20000, `frequentie ${f} in ${k.soort}`);
  }
  assert.equal(v.G.stats.fouten, 0);
  assert.equal(v.G.speel('bestaat-niet'), false, 'onbekende naam: stil, geen fout naar buiten');
  // later plannen kan ook, op de audioklok
  ctx.currentTime += 5;
  const voor = ctx.starts.length;
  v.G.speel('kaart', { over: 0.25 });
  assert.ok(Math.min(...ctx.starts.slice(voor)) >= ctx.currentTime + 0.25);
});

// eenvoudronde E5: een grote buit klinkt groter (meer munten, langer, een ting); een kleine blijft kort
test('geld erbij: hoe groter de buit naast de gewone buit, hoe meer munten en hoe langer', () => {
  const M = venster().G._intern.geldMaat;
  assert.equal(M({}), 0);
  assert.equal(M({ groot: true }), 1, 'groot blijft het grootste');
  assert.equal(M({ maat: 0.3, groot: true }), 0.3, 'maat gaat voor');
  assert.equal(M({ bedrag: 2500, gewoon: 5000 }), 0, 'de helft van gewoon: het kleinste');
  assert.ok(Math.abs(M({ bedrag: 5000, gewoon: 5000 }) - 1 / 3) < 1e-9, 'gewoon: een derde');
  assert.equal(M({ bedrag: 20000, gewoon: 5000 }), 1, 'vier keer gewoon: het grootste');
  assert.ok(M({ bedrag: 10000 }) < M({ bedrag: 1e6 }) && M({ bedrag: 1e7 }) === 1, 'zonder gewoon: naar het bedrag');
  const v = venster();
  tik(v);
  const ctx = v.ctx();
  const meet = o => {
    ctx.currentTime += 5;
    const voor = ctx.starts.length, k0 = ctx.knopen.length;
    assert.equal(v.G.speel('geld-erbij', Object.assign({ variatie: false }, o)), true);
    const eind = Math.max(...ctx.knopen.slice(k0).map(k => k.eind || 0)) - ctx.currentTime;
    return { starts: ctx.starts.length - voor, eind };
  };
  const klein = meet({ bedrag: 2000, gewoon: 5000 }), gewoon = meet({ bedrag: 5000, gewoon: 5000 }), groot = meet({ bedrag: 40000, gewoon: 5000 });
  assert.ok(klein.starts < gewoon.starts && gewoon.starts < groot.starts, `meer klanken bij meer buit: ${klein.starts}, ${gewoon.starts}, ${groot.starts}`);
  assert.ok(groot.eind > klein.eind + 0.3, `een grote buit klinkt langer na (${klein.eind.toFixed(2)} tegen ${groot.eind.toFixed(2)} s)`);
  assert.ok(klein.eind < 0.5, 'een kleine buit is kort');
});

// ---------------------------------------------------------------- 3. volumes
test('volumes: hoofd 60%, kanalen uit S.inst.geluid, per speler onthouden', () => {
  const opslag = {};
  const v = venster({ opslag });
  tik(v);
  const { hoofd, kanaal } = v.G._intern.knopen();
  assert.equal(v.G.aan(), true, 'standaard aan');
  assert.equal(v.G.volume('hoofd'), 0.6);
  assert.equal(hoofd.gain.value, 0.6);
  assert.deepEqual(['interface', 'spel', 'casino', 'sfeer'].map(k => v.G.volume(k)), [0.6, 1, 0.8, 0.6]);
  assert.equal(kanaal.casino.droog.gain.value, 0.8);
  assert.equal(kanaal.casino.nat.gain.value, 0.8, 'de galm volgt het kanaal');

  assert.equal(v.G.volume('spel', 0.5), 0.5);
  assert.equal(kanaal.spel.droog.gain.value, 0.5);
  assert.equal(v.w.S.inst.geluid[0], 0.5, 'spel staat in S (gaat mee naar de server)');
  v.G.volume('meldingen', 0.3);
  assert.equal(v.G.volume('interface'), 0.3);
  assert.equal(v.w.S.inst.geluid[2], 0.3);
  v.G.volume('hoofd', 0.25);
  assert.equal(hoofd.gain.value, 0.25);
  assert.equal(v.G.volume('casino', 7), 1, 'begrensd op 1');
  assert.equal(v.G.volume('sfeer', -1), 0, 'begrensd op 0');
  assert.equal(v.G.volume('muziek', 0.5), null, 'onbekend kanaal');
  assert.ok(v.w.na > 0, 'S gewijzigd → OW.na()');

  // een stem gaat via zijn eigen kanaal
  v.ctx().currentTime += 5;
  v.G.speel('kaart');
  const stem = v.ctx().knopen.filter(k => k.soort === 'gain' && k.uit.includes(kanaal.casino.droog));
  assert.equal(stem.length, 1, 'kaart loopt via het kanaal casino');

  // dezelfde speler later: hoofd en sfeer uit localStorage; een andere speler begint met de standaard
  const l = JSON.parse(opslag.ow_geluid);
  assert.equal(l.Tester.hoofd, 0.25);
  const zelfde = venster({ opslag, stand: false });
  assert.equal(zelfde.G.volume('hoofd'), 0.25);
  assert.equal(zelfde.G.volume('spel'), 0.5);
  const ander = venster({ opslag, straatnaam: 'Ander', stand: false });
  assert.equal(ander.G.volume('hoofd'), 0.6);
  assert.equal(ander.G.aan(), true);
});

// ---------------------------------------------------------------- 4. stil
test('geluid uit: niets speelt, geen nieuwe knopen, en dat blijft zo voor deze speler', () => {
  const opslag = {};
  const v = venster({ opslag });
  tik(v);
  const ctx = v.ctx();
  assert.equal(v.G.aan(false), false);
  assert.equal(v.G._intern.knopen().hoofd.gain.value, 0, 'hoofd naar 0');
  const knopen = ctx.knopen.length;
  for (const n of v.G.namen) { ctx.currentTime += 1; assert.equal(v.G.speel(n), false, n + ' is stil'); }
  assert.equal(ctx.knopen.length, knopen, 'geen enkele knoop gemaakt');

  const later = venster({ opslag });
  assert.equal(later.G.aan(), false, 'onthouden');
  tik(later);
  assert.equal(later.contexten.length, 0, 'met geluid uit wordt er geen context gemaakt');
  assert.equal(later.G.speel('klik'), false);
  later.G.aan(true);                                 // de knop is zelf een aanraking
  assert.equal(later.contexten.length, 1);
  assert.equal(later.G.speel('klik'), true);
});

test('kanaal op 0 of hoofd op 0: stil', () => {
  const v = venster();
  tik(v);
  const ctx = v.ctx();
  v.G.volume('casino', 0);
  const n = ctx.knopen.length;
  assert.equal(v.G.speel('fiche'), false);
  assert.equal(v.G.speel('klik'), true, 'andere kanalen spelen door');
  assert.ok(ctx.knopen.length > n);
  v.G.volume('hoofd', 0);
  ctx.currentTime += 1;
  assert.equal(v.G.speel('klik'), false);
});

test('tabblad verborgen: context geschorst en niets speelt; zichtbaar: weer aan', () => {
  const v = venster();
  tik(v);
  const ctx = v.ctx();
  v.document.hidden = true;
  v.vuur('visibilitychange');
  assert.equal(ctx.geschorst, 1);
  assert.equal(ctx.state, 'suspended');
  const n = ctx.knopen.length;
  assert.equal(v.G.speel('bevestiging'), false);
  assert.equal(ctx.knopen.length, n);
  v.document.hidden = false;
  v.vuur('visibilitychange');
  assert.equal(ctx.state, 'running');
  assert.equal(v.G._intern.knopen().hoofd.gain.value, 0.6);
  assert.equal(v.G.speel('bevestiging'), true);
});

// ---------------------------------------------------------------- 5. nooit lawaai
test('stemmen begrensd, niet stapelen, kleine variatie in toonhoogte', () => {
  const v = venster();
  tik(v);
  const ctx = v.ctx();
  // dertig keer in dezelfde tik: één keer
  let raak = 0;
  for (let i = 0; i < 30; i++) raak += v.G.speel('fiche') ? 1 : 0;
  assert.equal(raak, 1, 'hetzelfde geluid binnen 25 ms telt één keer');
  // snel na elkaar (elke 30 ms) en door elkaar: nooit meer dan 10 levend, nooit meer dan 3 dezelfde
  const namen = ['rol', 'sirene', 'rang-omhoog', 'geld-erbij', 'fiche', 'kaart', 'bevestiging', 'slot-open'];
  let maxDezelfde = 0;
  for (let i = 0; i < 80; i++) {
    ctx.currentTime += 0.03;
    v.G.speel(namen[i % namen.length], { groot: true });
    v.G.speel('rol', { duur: 3 });
    const s = v.G.stand();
    assert.ok(s.stemmen <= v.G._intern.MAX_STEMMEN, `stemmen ${s.stemmen}`);   // een verdrongen stem dooft nog 30 ms uit en telt niet
    maxDezelfde = Math.max(maxDezelfde, v.G._intern.levend('rol'));
  }
  assert.ok(maxDezelfde <= 3, 'hooguit drie keer hetzelfde tegelijk: ' + maxDezelfde);
  assert.ok(v.G.stats.verdrongen > 0, 'de oudste maakte plaats');

  // variatie: twee kliks klinken niet precies gelijk; met variatie: false wel
  const eersteFreq = () => {
    ctx.currentTime += 1;
    const voor = ctx.knopen.length;
    v.G.speel('klik');
    return ctx.knopen.slice(voor).find(k => k.soort === 'osc').frequency.log[0][1];
  };
  const freqs = new Set();
  for (let i = 0; i < 6; i++) freqs.add(eersteFreq());
  assert.ok(freqs.size > 1, 'toonhoogte varieert');
  for (const f of freqs) assert.ok(Math.abs(Math.log2(f / 1850)) * 1200 <= 36, 'variatie blijft klein (±35 cent)');
  const vast = new Set();
  for (let i = 0; i < 3; i++) {
    ctx.currentTime += 1;
    const voor = ctx.knopen.length;
    v.G.speel('klik', { variatie: false });
    vast.add(ctx.knopen.slice(voor).find(k => k.soort === 'osc').frequency.log[0][1]);
  }
  assert.equal(vast.size, 1);
});

// ---------------------------------------------------------------- de knop
test('knop: HTML met de goede staat, de actie zet geluid uit en aan', () => {
  const v = venster();
  const html = String(v.G.knop('hud__vak hud__bel'));
  assert.match(html, /data-actie="geluid-wissel"/);
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /#i-geluid"/);
  assert.match(html, /class="hud__vak hud__bel geluid-knop"/);
  assert.equal(typeof v.acties['geluid-wissel'], 'function');
  v.acties['geluid-wissel']();
  assert.equal(v.G.aan(), false);
  assert.match(String(v.G.knop()), /aria-pressed="false".*#i-geluid-uit/);
  v.acties['geluid-wissel']();
  assert.equal(v.G.aan(), true);
  assert.equal(v.contexten.length, 1, 'aanzetten met de knop start de context');
});
