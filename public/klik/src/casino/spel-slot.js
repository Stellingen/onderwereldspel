/* casino/spel-slot.js (M4-S slots: Suikerbaron, Gouden Draak, Visdief; ontwerp 07 v2 §2.1 tot §2.3, §8 en §10).
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * Wat de drie slots delen. Dit bestand staat in elk van de drie bundels vóór het spel en meldt zich één keer aan als
 * OW.casino.slot. Een slot zegt OW.casino.spel(id, { maak: schil => OW.casino.slot.maak(schil, spec) }).
 *
 *   spec = { id, klasse, koop: [{keuze, prijs, titel, tekst}], ante: {prijs (in honderdsten), tekst} of niets,
 *            scene() → svg-tekst voor de achtergrond, maak(api) → spel }
 *   Ante en Bonus kopen staan als knoppen in een rij boven de draaiknop (C1, 19 december), niet in het menu: Ante aan/uit
 *   (de draai kost dan prijs/100 × je inzet, bonus vaker), Bonus kopen opent één bevestiging met de prijs.
 *   spel = { kast(W, H) → {breed, hoog}  de maat van het doek bij de ruimte die er is
 *            bak(b)                      atlas en basis bakken (na het eerste beeld, één keer per maat en dpr)
 *            begin(klok)                 de rollen gaan meteen draaien (vóór het antwoord van de server)
 *            speel(r, F, o) → belofte    de uitslag afspelen; F is de tijdlijn van deze ronde, o.feest = uit > inzet
 *            rust(r)                     de eindstand zonder animatie (hervatten, overslaan na een verborgen tabblad)
 *            terug()                     een fout: alles terug naar de vorige stand
 *            versnel(n)                  1 = deze spin naar het eind, 2 = de hele ronde
 *            update(klok) → beweegt?     teken(ctx, b)     tabel() → html     deeltje(ctx, i, maat) }
 *
 * Tijdlijn (Film): alles volgt de klok van bord.js; posities uit de klok, nooit uit het aantal frames. F.wacht(ms) en
 * F.tween(ms, fn(u)) geven een belofte. Overslaan (tweede tik, Draai, Esc) zet alles wat loopt meteen op het eind; een
 * verborgen tabblad slaat de hele ronde over. Na de ronde: 0 rAF.
 *
 * Rollen (Rol): topsnelheid 22 / 30 / 36 cel/s, remmen 300 / 200 / 140 ms, na elkaar 150 / 90 / 50 ms (1× / 2× / 3×),
 * stoppen op zijn vroegst na 650 ms (1×). Een rol kent zijn uitkomst pas bij het remmen; de laatste rol stopt in hetzelfde
 * ritme als de andere (geen extra wachttijd na twee scatters). De vulling rond het venster bevat nooit een scatter.
 *
 * Vieren (B8): x = uit / inzet (bij kopen de koopprijs). x ≤ 1: grijs, geen gloed, geen winstgeluid ("Inzet terug" bij
 * precies de inzet). 1 tot 5: lijnen oplichten; 5 tot 20: plus munten; 20: "Grote winst"; 100: "Megawinst"; 500:
 * "Enorme winst". De viering blokkeert nooit: tik of Draai = klaar.
 *
 * Automatisch: hooguit 25 rondes, altijd een stopgrens op saldo; stopt bij elke bonus en bij elke winst vanaf 20×.
 * Toetsen: spatie of Enter = Draai (tijdens een ronde: sneller), Esc = naar het eind, − en + = inzet, A = automatisch.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino = OW.casino || {};
  if (C.slot) return;
  const { h } = OW;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);

  // bedragen van slots hebben centen (een inzet van € 1 kan € 0,46 opleveren); ronde bedragen zonder ',00'
  const bedrag = (c, o) => OW.geld.tekst(c, Object.assign({ soort: 'gewoon', centen: c % 100 !== 0 }, o || {}));
  const TEMPO = {
    1: { v: 22, rem: 300, na: 150, min: 650, f: 1 },
    2: { v: 30, rem: 200, na: 90, min: 420, f: 0.6 },
    3: { v: 36, rem: 140, na: 50, min: 260, f: 0.36 }
  };
  const TREDEN = [[500, 'Enorme winst', 'enorm'], [100, 'Megawinst', 'mega'], [20, 'Grote winst', 'groot']];

  // ---------------------------------------------------------------- tijdlijn
  class Film {
    constructor(klok, wek) { this.klok = klok; this.wek = wek; this.niveau = 0; this.tw = []; this.wt = []; }
    wacht(ms) {
      if (this.niveau || !(ms > 0)) return Promise.resolve();
      return new Promise(res => { this.wt.push({ t: this.klok() + ms, res }); this.wek(); });
    }
    tween(ms, fn) {
      if (this.niveau || !(ms > 0)) { fn(1); return Promise.resolve(); }
      fn(0);
      return new Promise(res => { this.tw.push({ t0: this.klok(), ms, fn, res }); this.wek(); });
    }
    tik(k) {
      for (let i = this.tw.length - 1; i >= 0; i--) {
        const x = this.tw[i], u = Math.min(1, Math.max(0, (k - x.t0) / x.ms));
        x.fn(u);
        if (u >= 1) { this.tw.splice(i, 1); x.res(); }
      }
      for (let i = this.wt.length - 1; i >= 0; i--) { const x = this.wt[i]; if (k >= x.t) { this.wt.splice(i, 1); x.res(); } }
    }
    versnel(n) {
      this.niveau = Math.max(this.niveau, n);
      const tw = this.tw.splice(0), wt = this.wt.splice(0);
      for (const x of tw) { x.fn(1); x.res(); }
      for (const x of wt) x.res();
    }
    // begin van een nieuwe spin: "deze spin naar het eind" geldt niet meer
    punt() { if (this.niveau === 1) this.niveau = 0; }
    bezig() { return this.tw.length + this.wt.length > 0; }
  }

  // ---------------------------------------------------------------- een rol
  // p = positie in cellen; cel i staat op y = (i − p) × cel. p loopt terug: de symbolen bewegen omlaag.
  class Rol {
    constructor(n, vul) { this.n = n; this.vul = vul; this.vast = new Map(); this.p = 0; this.v = 0; this.fase = 'rust'; this.codes = null; }
    zet(codes) {
      this.vast.clear();
      this.p = Math.round(this.p);
      for (let j = 0; j < this.n; j++) this.vast.set(this.p + j, codes[j]);
      this.codes = codes.slice(); this.fase = 'rust'; this.v = 0;
    }
    sym(i) { return this.vast.has(i) ? this.vast.get(i) : this.vul(i); }
    start(k, T) {
      if (this.fase !== 'rust') return;
      this.fase = 'draait'; this.t0 = k; this.p0 = this.p; this.vmax = T.v; this.A = 140; this.pT = null;
      // houd alleen het venster van nu vast; wat erboven komt is vulling
      for (const i of Array.from(this.vast.keys())) if (i < this.p0 || i >= this.p0 + this.n) this.vast.delete(i);
    }
    posDraai(k) {
      const dt = Math.max(0, k - this.t0);
      const s = dt < this.A ? dt * dt / (2 * this.A) : dt - this.A / 2;
      // eerst een tikje omhoog (de rol "haalt uit"), dan omlaag
      const kick = dt < 90 ? 0.14 * Math.sin(dt / 90 * Math.PI) : 0;
      return this.p0 + kick - this.vmax * s / 1000;
    }
    // stop op klok ts met de uitkomst codes; geeft de klok waarop de rol stilstaat
    stop(k, ts, codes, T) {
      if (this.fase === 'rust') this.start(k, T);
      this.ts = Math.max(ts, k);
      this.pS = this.posDraai(this.ts);
      const D = Math.max(this.n + 2, Math.ceil(this.vmax * T.rem / 1000 * 0.6));
      this.pT = Math.floor(this.pS) - D;
      this.dS = this.pS - this.pT;
      this.B = T.rem;
      for (let j = 0; j < this.n; j++) this.vast.set(this.pT + j, codes[j]);
      this.codes = codes.slice();
      this.fase = 'stopt';
      this.eind = this.ts + this.B + 120;
      return this.ts + this.B;
    }
    update(k) {
      if (this.fase === 'rust') { this.v = 0; return false; }
      if (this.fase === 'draait' || k < this.ts) {
        this.p = this.posDraai(k);
        this.v = this.vmax * Math.min(1, (k - this.t0) / this.A);
        return true;
      }
      const u = (k - this.ts) / this.B;
      if (u < 1) {
        const m = this.vmax * this.B / 1000 / this.dS;
        const e = (u * u * u - 2 * u * u + u) * m + (3 * u * u - 2 * u * u * u);
        const de = (3 * u * u - 4 * u + 1) * m + (6 * u - 6 * u * u);
        this.p = this.pS - this.dS * e;
        this.v = this.dS * de / this.B * 1000;
        return true;
      }
      const u2 = (k - this.ts - this.B) / 120;
      if (u2 < 1) { this.p = this.pT - 0.08 * Math.sin(Math.PI * u2); this.v = 0; return true; }
      this.rust();
      return false;
    }
    rust() {
      if (this.codes && this.pT != null && this.fase !== 'rust') this.p = this.pT;
      this.fase = 'rust'; this.v = 0;
      // alleen het venster vasthouden
      const p = Math.round(this.p);
      for (const i of Array.from(this.vast.keys())) if (i < p || i >= p + this.n) this.vast.delete(i);
    }
    // zichtbare cellen: [{i, code, dy}] met dy in cellen vanaf de bovenkant van het venster
    zichtbaar() {
      const uit = [], a = Math.floor(this.p);
      for (let i = a; i <= a + this.n; i++) {
        const dy = i - this.p;
        if (dy > -1 && dy < this.n) uit.push({ i, code: this.sym(i), dy });
      }
      return uit;
    }
  }

  // kleine generator met een zaad (vulling van de rollen; nooit de uitkomst)
  function zaadVan(s) {
    let x = 2166136261;
    s = String(s);
    for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
    return x >>> 0;
  }
  function hash3(a, b, c) {
    let x = (a ^ Math.imul(b + 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(c + 0x632BE5AB, 0xC2B2AE35)) >>> 0;
    x ^= x >>> 16; x = Math.imul(x, 0x7FEB352D); x ^= x >>> 15; x = Math.imul(x, 0x846CA68B); x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  function kiesGewicht(u, lijst, gew) {
    let t = 0;
    for (const g of gew) t += g;
    let r = u * t;
    for (let i = 0; i < lijst.length; i++) { r -= gew[i]; if (r < 0) return lijst[i]; }
    return lijst[lijst.length - 1];
  }

  // lijnwinst per lijn (zelfde regels als de motor; alleen om te tonen welke lijn betaalt)
  function lijnen(g, R, L, o) {
    const uit = [];
    for (let l = 0; l < L.length; l++) {
      let sym = -1, n = 0;
      for (let c = 0; c < 5; c++) {
        const x = g[c * R + L[l][c]];
        if (o.breek(x)) break;
        if (x === o.wild) { n++; continue; }
        if (sym < 0) { sym = x; n++; continue; }
        if (x === sym) { n++; continue; }
        break;
      }
      if (sym < 0 && n >= 3) sym = o.alleenWild;
      if (sym >= 0 && n >= 3) {
        const hh = o.tabel[sym][n - 3];
        const cellen = [];
        for (let c = 0; c < n; c++) cellen.push(c * R + L[l][c]);
        uit.push({ l, sym, n, h: hh, cellen });
      }
    }
    return uit;
  }

  // ---------------------------------------------------------------- eigen klanken via geluid.klank (kanaal Casino)
  // Elk recept meldt zich één keer aan als 'sl.<naam>' bij geluid.js; zo gaan de slotklanken door hetzelfde kanaal, dezelfde
  // compressor en dezelfde grenzen tegen stapelen als de rest van het casino. Een recept krijgt (c, t, o) zoals voorheen;
  // bouw.toon en bouw.ruis tekenen op de bouwstenen van geluid.js. Sterkte × 0,73: het oude eigen kanaal stond op 0,55 in
  // plaats van 0,75, zo blijft de verhouding met de andere geluiden gelijk.
  let G = null;
  const ZACHT = 0.73;
  const bouw = {
    toon(c, t, f, duur, o) { o = Object.assign({}, o); o.sterkte = (o.sterkte || 0.2) * ZACHT; o.aan = o.aan || 0.004; if (G) G.toon(t, f, duur + 0.01, o); },
    ruis(c, t, duur, o) { o = Object.assign({}, o); o.sterkte = (o.sterkte || 0.2) * ZACHT; o.aan = o.aan || 0.004; o.freq = o.freq || 1500; if (G) G.geruis(t, duur + 0.01, o); }
  };
  // naam → recept(c, t, o); de spellen zetten hun eigen recepten erbij
  const RECEPT = {
    start(c, t) { bouw.ruis(c, t, 0.32, { freq: 400, naar: 1400, q: 0.8, sterkte: 0.08, aan: 0.08 }); },
    rol(c, t, o) { const n = (o && o.n) || 0; bouw.toon(c, t, 150 - n * 6, 0.09, { vorm: 'triangle', sterkte: 0.22 }); bouw.ruis(c, t, 0.05, { freq: 2200, q: 3, sterkte: 0.12, offset: n * 0.07 }); },
    tel(c, t) { bouw.toon(c, t, 1320, 0.05, { vorm: 'sine', sterkte: 0.05 }); },
    klik(c, t) { bouw.ruis(c, t, 0.03, { freq: 3200, q: 4, sterkte: 0.12 }); }
  };
  const aangemeld = new Set();
  function klank(naam, tPerf, o) {
    if (!C.geluid || !C.geluid.klank || !RECEPT[naam]) return;
    const n = 'sl.' + naam;
    if (!aangemeld.has(naam)) {
      C.geluid.klank(n, (t, oo, g) => { G = g; try { RECEPT[naam](null, t, oo); } finally { G = null; } });
      aangemeld.add(naam);
    }
    if (tPerf != null) C.geluid.op(n, tPerf, o || {}); else C.geluid.speel(n, o || {});   // meteen op de audioklok, zoals voorheen
  }
  function klankStop() { if (C.geluid) C.geluid.stop('sl.'); }

  // ---------------------------------------------------------------- de schil van een slot
  function maak(schil, spec) {
    const id = spec.id;
    const D = C.data.v1[id];
    const vk = schil.voorkeur();
    const breedScherm = () => w.innerWidth >= 1024;

    let fase = 'rust';            // rust · speelt
    let ronde = null, film = null, gestopt = false, auto = null, autoTimer = 0, laatsteX = 0, bannerDicht = null;
    let vorige = null;            // de ronde die nu in beeld staat

    function tempo() { return TEMPO[schil.minderBeweging() ? 3 : schil.snelheid()] || TEMPO[1]; }

    // ---------------------------------------------------------------- inzet
    function limieten() {
      let l = schil.limieten();
      if (!l) {
        try {
          const x = (w.T && w.T.tegoed && w.T.tegoed.xp) || 0;
          const rang = OW.regels.rangen.stand(x).rang;
          l = C.data.limieten(Math.max(rang, 2), OW.regels.lid.tier((w.T && w.T.tier) || 0));
        } catch (e) { l = { minInzet: 100, maxInzet: { [id]: 500 } }; }
      }
      return { min: l.minInzet, max: Math.max(l.minInzet, l.maxInzet[id] || l.minInzet) };
    }
    let treden = [];
    function maakTreden() {
      const L = limieten();
      treden = C.data.LADDER.map(e => e * 100).filter(c => c >= L.min && c <= L.max);
      if (!treden.length) treden = [L.min];
    }
    maakTreden();
    let inzet = treden.includes(vk.inzet) ? vk.inzet : treden[0];

    // ---------------------------------------------------------------- opbouw
    const KOOP = spec.koop || [];
    const ANTE = spec.ante || null;
    let ante = !!(ANTE && vk.ante);
    schil.veld.replaceChildren();
    OW.morph(schil.veld, h`<div class="slot slot--${spec.klasse}" data-fase="rust">
      <div class="slot__strook">
        <p class="slot__info" data-info>Kies je inzet en druk op Draai.</p>
        <p class="slot__winst" data-winstvak><span>Winst</span> <b class="getal" data-winst>${bedrag(0)}</b></p>
        <div class="slot__hud" data-hud hidden>
          <p class="slot__teller"><b data-teller></b><span data-extra></span></p>
          <p class="slot__winst slot__bonustotaal"><span>Bonus</span> <b class="getal" data-bonus></b></p>
          <button type="button" class="slot__eind" data-sl="eind">Naar het eind</button>
        </div>
      </div>
      <div class="slot__kast" data-kast>
        <canvas class="slot__doek" data-doek aria-label="${spec.naam}: de rollen" role="img"></canvas>
        <div class="slot__banner" data-banner hidden><p class="slot__bkop" data-bkop></p><p class="slot__bbedrag getal" data-bbedrag></p><p class="slot__bsub" data-bsub></p></div>
      </div>
      <p class="slot__lijnen" data-lijnen aria-hidden="true"></p>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="sl-wrap">${ANTE || KOOP.length ? h`<div class="sl-extra">
      ${ANTE ? h`<button type="button" class="sl-extra__knop sl-extra__ante" data-sl="ante" aria-pressed="false"><span class="sl-extra__titel">Ante</span><span class="sl-extra__sub" data-antesub></span></button>` : ''}
      ${KOOP.length ? h`<button type="button" class="sl-extra__knop sl-extra__koop" data-sl="koop" aria-haspopup="dialog"><span class="sl-extra__titel">Bonus kopen</span><span class="sl-extra__sub getal" data-koopsub></span></button>` : ''}
    </div>` : ''}<div class="sl-balk">
      <button type="button" class="sl-balk__knop sl-balk__snel" data-sl="snel" aria-label="Snelheid">${ico('snel')}<span data-snel>1×</span></button>
      <button type="button" class="sl-balk__knop sl-balk__rond" data-sl="min" aria-label="Lagere inzet">${ico('min')}</button>
      <button type="button" class="sl-balk__draai" data-sl="draai"><span class="sl-balk__woord" data-woord>Draai</span><span class="sl-balk__inzet getal" data-inzet></span></button>
      <button type="button" class="sl-balk__knop sl-balk__rond" data-sl="plus" aria-label="Hogere inzet">${ico('plus')}</button>
      <button type="button" class="sl-balk__knop sl-balk__auto" data-sl="auto" aria-haspopup="dialog"><span data-auto>Auto</span></button>
      <button type="button" class="sl-balk__knop" data-sl="meer" aria-haspopup="dialog" aria-label="Meer: uitleg en bonus kopen">${ico('meer')}</button>
    </div></div>`.html);

    const q = s => schil.veld.querySelector(s), qb = s => schil.balk.querySelector(s);
    const el = {
      slot: q('.slot'), kast: q('[data-kast]'), doek: q('[data-doek]'), info: q('[data-info]'), winst: q('[data-winst]'), winstvak: q('[data-winstvak]'),
      hud: q('[data-hud]'), teller: q('[data-teller]'), extra: q('[data-extra]'), bonus: q('[data-bonus]'), banner: q('[data-banner]'),
      bkop: q('[data-bkop]'), bbedrag: q('[data-bbedrag]'), bsub: q('[data-bsub]'), lijnen: q('[data-lijnen]'),
      draai: qb('[data-sl="draai"]'), woord: qb('[data-woord]'), inzet: qb('[data-inzet]'), min: qb('[data-sl="min"]'), plus: qb('[data-sl="plus"]'),
      snel: qb('[data-snel]'), snelKnop: qb('[data-sl="snel"]'), auto: qb('[data-auto]'), autoKnop: qb('[data-sl="auto"]'),
      ante: qb('[data-sl="ante"]'), anteSub: qb('[data-antesub]'), koop: qb('[data-sl="koop"]'), koopSub: qb('[data-koopsub]')
    };
    // de achtergrond: een getekende plek (één svg als achtergrond, geen extra elementen)
    if (spec.scene) {
      if (!spec._sceneUrl) spec._sceneUrl = 'url("data:image/svg+xml,' + encodeURIComponent(spec.scene()) + '")';
      el.slot.style.setProperty('--scene', spec._sceneUrl);
    }

    // ---------------------------------------------------------------- het spel en het doek
    const api = {
      schil, D, tempo, bedrag, klank, Rol, lijnen, zaadVan, hash3, kiesGewicht,
      basisInzet: () => (ronde && ronde.zicht && ronde.zicht.basis) || inzet,
      info: t => { if (el.info.textContent !== t) el.info.textContent = t; },
      lijnTekst: t => { el.lijnen.textContent = t || ''; },
      winst: (c, o) => zetWinst(c, o),
      hud: x => zetHud(x),
      banner: (x, F) => banner(x, F),
      wek: () => { if (brd && !brd.loopt()) brd.start(); },
      klok: () => brd.klok(),
      label: (t, s) => brd.label(t, s),
      kleur: () => (laatsteX > 1 ? 'feest' : 'neutraal')
    };
    const spel = spec.maak(api);
    let maat = spel.kast(...ruimte());
    const brd = C.bord(el.doek, { breed: maat.breed, hoog: maat.hoog, update, teken, naarEind: () => naarEind(), opMaatWissel: () => bakNu(true) });
    api.bord = brd;
    el.kast.style.setProperty('--kb', maat.breed + 'px');
    el.kast.style.setProperty('--kh', maat.hoog + 'px');

    function ruimte() {
      const breed = breedScherm();
      const W = breed ? Math.min(w.innerWidth - 244 - 96, 900) : Math.min(w.innerWidth, 640) - 16;
      const H = breed ? w.innerHeight - 56 - 120 - 150 : w.innerHeight - 48 - 128 - 64;
      return [W, Math.max(240, H), breed];
    }

    // deeltjes bij winst vanaf 5× (munten, snoep, goud): uit de klok, ±1,5 s
    let deeltjes = null;
    const deeltjeDoeken = [];
    function strooi(n, klok) {
      const rnd = zaadVan(ronde ? ronde.ronde_id : 'x');
      deeltjes = { t0: klok, lijst: [] };
      for (let i = 0; i < n; i++) {
        const a = hash3(rnd, i, 1), b = hash3(rnd, i, 2), c = hash3(rnd, i, 3);
        deeltjes.lijst.push({ x: maat.breed * (0.2 + 0.6 * a), vx: (b - 0.5) * 260, vy: -380 - c * 420, s: i % Math.max(1, deeltjeDoeken.length), r: (a - 0.5) * 8, d: c * 160 });
      }
    }
    function tekenDeeltjes(x, klok) {
      if (!deeltjes || !deeltjeDoeken.length) return false;
      const t = (klok - deeltjes.t0) / 1000;
      if (t > 1.8) { deeltjes = null; return false; }
      const m = deeltjeDoeken.maat;
      for (const p of deeltjes.lijst) {
        const tt = t - p.d / 1000;
        if (tt < 0) continue;
        const px = p.x + p.vx * tt, py = maat.hoog * 0.55 + p.vy * tt + 900 * tt * tt;
        if (py > maat.hoog + m) continue;
        x.save();
        x.globalAlpha = Math.max(0, Math.min(1, (1.8 - t) * 2));
        x.translate(px, py); x.rotate(p.r * tt);
        x.drawImage(deeltjeDoeken[p.s], -m / 2, -m / 2, m, m);
        x.restore();
      }
      return true;
    }

    // ---------------------------------------------------------------- lus
    function update(klok) {
      if (film) film.tik(klok);
      const a = spel.update(klok);
      const b = !!deeltjes;
      return a || b || (film && film.bezig());
    }
    function teken(x) {
      spel.teken(x, brd);
      tekenDeeltjes(x, brd.klok());
    }
    function stilTekenen() { if (brd.ctx) teken(brd.ctx); }
    function naarEind() {
      // verborgen tabblad: de hele ronde naar het eind, zonder animatie
      if (film) film.versnel(2);
      spel.versnel(2);
      klankStop();
      deeltjes = null;
      stilTekenen();
    }

    // ---------------------------------------------------------------- strook, hud en banner
    function zetWinst(c, o) {
      o = o || {};
      el.winst.textContent = bedrag(c || 0);
      el.winstvak.classList.toggle('is-feest', !!o.feest && c > 0);
      el.winstvak.classList.toggle('is-grijs', !o.feest && c > 0);
    }
    function zetHud(x) {
      if (!x) { el.hud.hidden = true; el.slot.classList.remove('is-bonus'); return; }
      el.hud.hidden = false;
      el.slot.classList.add('is-bonus');
      if (x.teller != null) el.teller.textContent = x.teller;
      if (x.extra != null) el.extra.textContent = x.extra;
      if (x.totaal != null) el.bonus.textContent = bedrag(x.totaal);
    }
    // banner: {kop, bedrag, sub, soort, ms}; wacht ms of tot een tik (of overslaan). blijf: blijft staan tot de volgende spin
    function banner(x, F) {
      el.bkop.textContent = x.kop || '';
      el.bbedrag.textContent = x.bedrag != null ? bedrag(x.bedrag) : '';
      el.bbedrag.hidden = x.bedrag == null;
      el.bsub.textContent = x.sub || '';
      el.bsub.hidden = !x.sub;
      el.banner.className = 'slot__banner slot__banner--' + (x.soort || 'info');
      el.banner.hidden = false;
      if (x.blijf) return Promise.resolve();
      const tik = new Promise(res => { bannerDicht = res; });
      return Promise.race([F ? F.wacht(x.ms || 1400) : Promise.resolve(), tik]).then(() => { bannerDicht = null; el.banner.hidden = true; });
    }
    function bannerWeg() { el.banner.hidden = true; if (bannerDicht) { const r = bannerDicht; bannerDicht = null; r(); } }

    // ---------------------------------------------------------------- balk
    function kost(k) {
      const def = KOOP.find(x => x.keuze === k);
      if (def) return inzet * def.prijs;
      return ante && ANTE ? inzet * ANTE.prijs / 100 : inzet;
    }
    function tekenBalk() {
      el.inzet.textContent = bedrag(kost());
      if (el.ante) {
        el.ante.setAttribute('aria-pressed', ante ? 'true' : 'false');
        el.ante.classList.toggle('is-aan', ante);
        el.anteSub.textContent = ante ? `Aan · ${bedrag(kost())}` : 'Uit · bonus vaker';
        el.ante.setAttribute('aria-label', ante ? `Ante staat aan: je draai kost ${bedrag(kost())} en de bonus valt vaker. Tik om uit te zetten.`
          : `Ante staat uit. Aanzetten: je draai kost ${ANTE.prijs / 100 === 1.25 ? '1,25' : String(ANTE.prijs / 100).replace('.', ',')} keer je inzet en de bonus valt vaker.`);
        el.ante.disabled = fase === 'speelt' || !!auto;
      }
      if (el.koop) {
        const p = KOOP.length ? Math.min(...KOOP.map(kp => kp.prijs)) * inzet : 0;
        el.koopSub.textContent = (KOOP.length > 1 ? 'vanaf ' : '') + bedrag(p);
        el.koop.disabled = fase === 'speelt' || !!auto;
      }
      const i = treden.indexOf(inzet);
      el.min.disabled = fase === 'speelt' || !!auto || i <= 0;
      el.plus.disabled = fase === 'speelt' || !!auto || i < 0 || i >= treden.length - 1;
      el.woord.textContent = fase === 'speelt' ? (auto ? 'Sneller' : 'Sneller') : 'Draai';
      el.draai.setAttribute('aria-label', fase === 'speelt' ? 'Sneller: naar de uitslag' : `Draai voor ${bedrag(kost())}${ante ? ', met ante' : ''}`);
      const s = schil.snelheid();
      el.snel.textContent = s + '×';
      el.snelKnop.setAttribute('aria-label', `Snelheid ${s}×, tik voor ${s === 3 ? 1 : s + 1}×`);
      el.auto.textContent = auto ? 'Stop ' + auto.over : 'Auto';
      el.autoKnop.setAttribute('aria-label', auto ? `Automatisch stoppen, nog ${auto.over} rondes` : 'Automatisch spelen');
      el.autoKnop.classList.toggle('is-aan', !!auto);
      el.slot.setAttribute('data-fase', fase);
    }
    function zetInzet(c) {
      inzet = c; vk.inzet = c; schil.bewaar();
      tekenBalk();
      schil.zeg('Inzet ' + bedrag(c) + '.');
    }
    function stapInzet(d) {
      if (fase === 'speelt' || auto) return;
      const i = treden.indexOf(inzet) + d;
      if (i < 0 || i >= treden.length) { if (C.geluid) C.geluid.speel('fout'); return; }
      zetInzet(treden[i]);
      if (C.geluid) C.geluid.speel('fiche');
    }
    function snelheid() {
      const v = C.voorkeur();
      v.snel = (schil.snelheid() % 3) + 1;
      OW.na();
      tekenBalk();
      schil.zeg('Snelheid ' + v.snel + '×.');
    }

    // ---------------------------------------------------------------- een ronde
    async function draai(keuze) {
      if (fase === 'speelt') { versnel(1); return; }
      if (schil.bezig() || gestopt) return;
      keuze = keuze || {};
      const k = kost(keuze.koop);
      if (k > schil.saldo()) {
        schil.melding(schil.saldo() <= 0 ? 'Je saldo is op. De bank vind je onder Geld.' : 'Daar heb je niet genoeg spelgeld voor.', 'fout');
        if (C.geluid) C.geluid.speel('fout');
        stopAuto();
        return;
      }
      // zichtbaar in dezelfde handler: fase, knop, saldo, rollen
      fase = 'speelt';
      bannerWeg();
      schil.melding('');
      zetWinst(0);
      api.lijnTekst('');
      el.slot.classList.remove('is-uitslag', 'is-feest');
      tekenBalk();
      const saldoVoor = schil.saldo();
      schil.toonSaldo(saldoVoor - k);
      ronde = null;
      film = new Film(() => brd.klok(), api.wek);
      if (pendingVersnel) { pendingVersnel = 0; }
      spel.begin(brd.klok(), keuze);
      api.wek();
      klank('start');
      api.info(keuze.koop ? 'Je koopt de bonus…' : (spec.draaiTekst || 'De rollen draaien…'));
      const r = await schil.ronde({ inzet, keuze: keuze.koop ? { koop: keuze.koop } : ante && ANTE ? { ante: true } : {} });
      if (!r) {
        fase = 'rust';
        film = null;
        spel.terug();
        schil.toonSaldo(null);
        stilTekenen();
        tekenBalk();
        api.info('Kies je inzet en druk op Draai.');
        stopAuto();
        return;
      }
      vk.inzet = inzet; schil.bewaar();
      await speelRonde(r, { nieuw: true });
    }
    let pendingVersnel = 0;

    async function speelRonde(r, o) {
      ronde = r;
      vorige = r;
      const z = r.zicht || {};
      laatsteX = r.inzet > 0 ? r.uit / r.inzet : 0;
      const feest = laatsteX > 1;
      const F = film || (film = new Film(() => brd.klok(), api.wek));
      if (pendingVersnel) { F.versnel(pendingVersnel); pendingVersnel = 0; }
      if (document.hidden) F.versnel(2);
      const saldoNa = schil.saldo();            // na de inzet, zonder de uitbetaling (die is nog niet gezien)
      // een teller die nog loopt als de ronde al afgerond is, zet het saldo niet meer terug (afronden zet r._af)
      const toonWinst = c => { if (!r._af && !gestopt) schil.toonSaldo(saldoNa + Math.min(c, r.uit)); };
      try {
        await spel.speel(r, F, { feest, nieuw: !!o.nieuw, toonWinst, basis: z.basis || r.inzet });
      } catch (e) { OW.fout(e, 'slot ' + id); spel.rust(r); }
      if (gestopt) return;
      F.versnel(2);
      spel.rust(r);
      await afronden(r, o);
    }

    async function afronden(r, o) {
      const z = r.zicht || {};
      const x = laatsteX, feest = x > 1;
      zetHud(null);
      zetWinst(r.uit, { feest });
      el.slot.classList.add('is-uitslag');
      el.slot.classList.toggle('is-feest', feest);
      const netto = r.uit - r.inzet;
      let kop = '';
      if (feest) kop = `Je wint ${bedrag(r.uit)}`;
      else if (r.uit === r.inzet && r.uit > 0) kop = 'Inzet terug';
      else if (r.uit > 0) kop = `${bedrag(r.uit)} terug`;
      else kop = z.koop ? 'De bonus leverde niets op' : 'Niets terug';
      api.info(kop);
      const trede = feest ? TREDEN.find(t => x >= t[0]) : null;
      if (o.nieuw) {
        // feest alleen als je meer terugkrijgt dan je inzette; bij niets geen geluid
        if (r.uit > 0) schil.feest(r, null);
        if (feest && x >= 5 && !schil.minderBeweging() && !document.hidden) { strooi(x >= 20 ? 44 : 26, brd.klok()); api.wek(); }
      }
      if (trede) banner({ kop: trede[1], bedrag: r.uit, sub: `${Math.floor(x).toLocaleString('nl-NL')} keer je inzet`, soort: trede[2], blijf: true });
      else if (z.koop || (z.stappen && (z.stappen.bonus || z.stappen.gratis || z.stappen.munten))) {
        banner({ kop: feest ? 'Bonus klaar' : 'Bonus klaar', bedrag: r.uit, sub: feest ? `${x.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} keer je inzet` : (r.uit === r.inzet ? 'Inzet terug' : 'Minder dan je inzet'), soort: feest ? 'winst' : 'grijs', blijf: true });
      }
      const zin = `${spec.naam}. ` + (r.uit > 0 ? `Je krijgt ${bedrag(r.uit)} terug, netto ${netto >= 0 ? 'plus' : 'min'} ${bedrag(Math.abs(netto))}.` : `Je krijgt niets terug, netto min ${bedrag(r.inzet)}.`);
      fase = 'rust';
      film = null;
      r._af = true;
      if (o.herhaling) { schil.toonSaldo(null); tekenBalk(); return; }
      schil.klaar(r, zin);
      brd.rondeKlaar();
      tekenBalk();
      stilTekenen();
      if (o.nieuw) volgendeAuto(r, x);
    }

    function versnel(n) {
      if (fase !== 'speelt') return;
      bannerWeg();
      if (!film || !ronde) { pendingVersnel = Math.max(pendingVersnel, n); spel.versnel(n, true); return; }
      klankStop();
      film.versnel(n);
      spel.versnel(n);
      api.wek();
    }

    // ---------------------------------------------------------------- automatisch spelen
    function autoBlad(opener) {
      if (fase === 'speelt') return;
      if (auto) { stopAuto('Automatisch spelen gestopt.'); return; }
      const S = schil.saldo(), k = inzet;
      const grenzen = [10, 25, 50].map(n => Math.max(0, S - n * k)).filter((g, i, a) => a.indexOf(g) === i);
      let aantal = vk.autoAantal === 10 ? 10 : 25, grens = grenzen[Math.min(1, grenzen.length - 1)];
      const v = OW.venster({
        titel: 'Automatisch spelen', opener, klasse: 'blad--casino blad--slot',
        uitleg: `Hooguit 25 rondes van ${bedrag(k)}. Het stopt bij elke bonus, bij een winst vanaf 20 keer je inzet en bij je stopgrens.`,
        inhoud: h`<div class="sl-auto">
          <fieldset><legend>Aantal rondes</legend><div class="schakel" role="radiogroup">
            ${[10, 25].map(n => h`<button type="button" role="radio" class="schakel__knop" data-aantal="${n}" aria-checked="${n === aantal ? 'true' : 'false'}">${n}</button>`)}</div></fieldset>
          <fieldset><legend>Stop als je saldo onder dit bedrag komt</legend><div class="schakel schakel--stapel" role="radiogroup">
            ${grenzen.map(g => h`<button type="button" role="radio" class="schakel__knop" data-grens="${g}" aria-checked="${g === grens ? 'true' : 'false'}">${OW.geld.tekst(g, { soort: 'bezit' })}</button>`)}</div></fieldset>
        </div>`,
        knoppen: [{ tekst: 'Start', soort: 'hoofd', doe: () => startAuto(aantal, grens) }]
      });
      v.el.addEventListener('click', e => {
        const a = e.target.closest('[data-aantal]'), g = e.target.closest('[data-grens]');
        if (a) { aantal = +a.getAttribute('data-aantal'); for (const b of v.el.querySelectorAll('[data-aantal]')) b.setAttribute('aria-checked', b === a ? 'true' : 'false'); }
        if (g) { grens = +g.getAttribute('data-grens'); for (const b of v.el.querySelectorAll('[data-grens]')) b.setAttribute('aria-checked', b === g ? 'true' : 'false'); }
      });
    }
    function startAuto(aantal, grens) {
      aantal = Math.min(C.data.LIMIETEN.automatisch, aantal);
      vk.autoAantal = aantal; schil.bewaar();
      auto = { over: aantal, grens };
      tekenBalk();
      schil.zeg(`Automatisch: ${aantal} rondes.`);
      volgendeAutoNu();
    }
    function volgendeAutoNu() {
      if (!auto || gestopt) return;
      auto.over--;
      tekenBalk();
      draai();
    }
    function volgendeAuto(r, x) {
      if (!auto) return;
      const z = r.zicht || {};
      const bonus = z.stappen && (z.stappen.bonus || z.stappen.gratis || z.stappen.munten);
      if (bonus) return stopAuto('Automatisch gestopt: er was een bonus.');
      if (x >= 20) return stopAuto('Automatisch gestopt: winst vanaf 20 keer je inzet.');
      if (schil.saldo() - inzet < auto.grens) return stopAuto('Automatisch gestopt: je stopgrens is bereikt.');
      if (auto.over <= 0) return stopAuto('Automatisch spelen klaar.');
      clearTimeout(autoTimer);
      autoTimer = setTimeout(volgendeAutoNu, Math.round(700 * tempo().f) + 250);
    }
    function stopAuto(zin) {
      clearTimeout(autoTimer);
      if (!auto) return;
      auto = null;
      tekenBalk();
      if (zin) { schil.melding(zin); schil.zeg(zin); }
    }

    // ---------------------------------------------------------------- ante en bonus kopen (knoppen boven Draai)
    function zetAnte() {
      if (!ANTE || fase === 'speelt' || auto) return;
      ante = !ante; vk.ante = ante; schil.bewaar();
      tekenBalk();
      schil.zeg(ante ? `Ante aan. Je draai kost nu ${bedrag(kost())}.` : 'Ante uit.');
      if (C.geluid) C.geluid.speel('fiche');
    }
    function koopBlad(opener) {
      if (fase === 'speelt' || auto) return;
      const S = schil.saldo();
      const v = OW.venster({
        titel: 'Bonus kopen', opener, klasse: 'blad--casino blad--slot',
        inhoud: h`<div class="stapel">
          ${KOOP.map(kp => h`<div class="sl-koop">
            <div class="sl-koop__tekst"><p class="sl-koop__titel">${kp.titel}</p><p class="sl-koop__uitleg">${kp.tekst}</p></div>
            <button type="button" class="knop knop--hoofd sl-koop__knop" data-koop="${String(kp.keuze)}" ${kp.prijs * inzet > S ? OW.ruw('disabled') : ''}>Koop voor ${bedrag(kp.prijs * inzet)}</button>
          </div>`)}
          <p class="sl-koop__klein">${KOOP.length === 1 ? `${KOOP[0].prijs} keer` : 'Een vast aantal keer'} je inzet van ${bedrag(inzet)}. Kopen betaalt gemiddeld iets minder terug dan gewoon draaien (zie Zo werkt het). Een lagere inzet maakt de bonus goedkoper.</p>
        </div>`
      });
      v.el.addEventListener('click', e => {
        const b = e.target.closest('[data-koop]');
        if (!b || b.disabled) return;
        const s = b.getAttribute('data-koop');
        v.sluit();
        draai({ koop: s === 'true' ? true : s });
      });
    }

    // ---------------------------------------------------------------- meer: bonus kopen, uitleg
    function meerBlad(opener) {
      if (fase === 'speelt') return;
      const S = schil.saldo();
      const v = OW.venster({
        titel: spec.naam, opener, klasse: 'blad--casino blad--slot',
        inhoud: h`<div class="stapel">
          ${KOOP.map(kp => h`<div class="sl-koop">
            <div class="sl-koop__tekst"><p class="sl-koop__titel">${kp.titel}</p><p class="sl-koop__uitleg">${kp.tekst}</p></div>
            <button type="button" class="knop knop--hoofd sl-koop__knop" data-koop="${String(kp.keuze)}" ${kp.prijs * inzet > S ? OW.ruw('disabled') : ''}>Koop voor ${bedrag(kp.prijs * inzet)}</button>
          </div>`)}
          <p class="sl-koop__klein">Bij je inzet van ${bedrag(inzet)}. Kopen betaalt gemiddeld iets minder terug dan gewoon draaien (zie Zo werkt het).</p>
          <button type="button" class="rij rij--knop" data-cs="uitleg">${ico('info', 'rij__icoon ico')}<span class="rij__tekst"><span class="rij__titel">Zo werkt het</span><span class="rij__sub">Regels, uitbetaling en kansen</span></span></button>
        </div>`
      });
      v.el.addEventListener('click', e => {
        const b = e.target.closest('[data-koop]');
        if (!b || b.disabled) return;
        const s = b.getAttribute('data-koop');
        v.sluit();
        draai({ koop: s === 'true' ? true : s });
      });
    }

    // ---------------------------------------------------------------- invoer
    function bedien(wat, knop) {
      if (wat === 'draai') { if (auto && fase !== 'speelt') { stopAuto('Automatisch spelen gestopt.'); return; } draai(); }
      else if (wat === 'min') stapInzet(-1);
      else if (wat === 'plus') stapInzet(1);
      else if (wat === 'snel') snelheid();
      else if (wat === 'auto') { if (auto) stopAuto('Automatisch spelen gestopt.'); else autoBlad(knop); }
      else if (wat === 'meer') meerBlad(knop);
      else if (wat === 'ante') zetAnte();
      else if (wat === 'koop') koopBlad(knop);
      else if (wat === 'eind') versnel(2);
    }
    const VENSTER = new Set(['auto', 'meer', 'koop']);
    function opDown(e) {
      if (e.button !== 0) return;
      const k = e.target.closest('[data-sl]');
      if (k && !k.disabled) {
        k.classList.add('is-druk');
        const wat = k.getAttribute('data-sl');
        if (VENSTER.has(wat) && !auto) return;          // een venster opent bij click, anders sluit de tik het weer
        e.preventDefault();
        bedien(wat, k);
        return;
      }
      if (e.target.closest('[data-kast]')) {
        if (!el.banner.hidden && fase !== 'speelt') { bannerWeg(); return; }
        if (fase === 'speelt') versnel(1);
      }
    }
    function opUp() { for (const b of document.querySelectorAll('.slot .is-druk, .sl-balk .is-druk')) b.classList.remove('is-druk'); }
    function opKlik(e) {
      const k = e.target.closest('[data-sl]');
      if (!k || k.disabled) return;
      const wat = k.getAttribute('data-sl');
      if (VENSTER.has(wat) && e.detail !== 0 && !auto) { bedien(wat, k); return; }
      if (e.detail !== 0) return;
      bedien(wat, k);
    }
    function toets(e) {
      const t = e.target;
      const opKnop = t.closest && t.closest('button, a, input, select, textarea');
      if (e.code === 'Escape' && fase === 'speelt') { e.preventDefault(); versnel(2); return true; }
      if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') && !opKnop) {
        e.preventDefault();
        if (e.repeat) return true;
        if (!el.banner.hidden && fase !== 'speelt' && e.code !== 'Space') { bannerWeg(); return true; }
        if (auto && fase !== 'speelt') { stopAuto('Automatisch spelen gestopt.'); return true; }
        el.draai.classList.add('is-druk');
        setTimeout(() => el.draai.classList.remove('is-druk'), 120);
        draai();
        return true;
      }
      if (opKnop) return false;
      if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.code === 'ArrowDown') { e.preventDefault(); stapInzet(-1); return true; }
      if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.code === 'ArrowUp') { e.preventDefault(); stapInzet(1); return true; }
      if (e.code === 'KeyA' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); bedien('auto', el.autoKnop); return true; }
      return false;
    }
    schil.veld.addEventListener('pointerdown', opDown);
    schil.balk.addEventListener('pointerdown', opDown);
    schil.veld.addEventListener('click', opKlik);
    schil.balk.addEventListener('click', opKlik);
    w.addEventListener('pointerup', opUp);
    w.addEventListener('pointercancel', opUp);

    // ---------------------------------------------------------------- bakken (na het eerste beeld; bewaard per maat)
    const BAK = spec._bak || (spec._bak = new Map());
    function bakNu(opnieuw) {
      const sleutel = maat.breed + 'x' + maat.hoog + '@' + brd.dpr;
      if (opnieuw) BAK.delete(sleutel);
      let c = BAK.get(sleutel);
      if (!c) {
        c = spel.bak(brd);
        c.basis = C.bord.nieuwDoek(brd.basis.width, brd.basis.height);
        c.basis.getContext('2d').drawImage(brd.basis, 0, 0);
        // deeltjes: kleine sprites van het spel zelf
        const m = Math.round(maat.breed / 14);
        c.deeltjes = [];
        for (let i = 0; i < 4; i++) { const d = brd.doek(m, m); spel.deeltje(d.ctx, i, m); c.deeltjes.push(d.doek); }
        c.deeltjes.maat = m;
        BAK.set(sleutel, c);
      } else {
        const bc = brd.basis.getContext('2d');
        bc.setTransform(1, 0, 0, 1, 0, 0);
        bc.drawImage(c.basis, 0, 0);
        if (spel.neem) spel.neem(c);
      }
      deeltjeDoeken.length = 0;
      for (const d of c.deeltjes) deeltjeDoeken.push(d);
      deeltjeDoeken.maat = c.deeltjes.maat;
      if (fase !== 'speelt') stilTekenen();
    }
    function opMaat() {
      const m = spel.kast(...ruimte());
      if (m.breed === maat.breed && m.hoog === maat.hoog) return;
      maat = m;
      brd.maat(m.breed, m.hoog);
      el.kast.style.setProperty('--kb', m.breed + 'px');
      el.kast.style.setProperty('--kh', m.hoog + 'px');
      bakNu();
    }
    let maatRaf = 0;
    const opResize = () => { if (!maatRaf) maatRaf = w.requestAnimationFrame(() => { maatRaf = 0; if (fase !== 'speelt') opMaat(); }); };
    w.addEventListener('resize', opResize);

    tekenBalk();
    // eerste beeld meteen, met een eenvoudige tekening; de atlas na het eerste beeld
    if (BAK.size && BAK.has(maat.breed + 'x' + maat.hoog + '@' + brd.dpr)) bakNu();
    else w.requestAnimationFrame(() => setTimeout(() => { if (!gestopt) bakNu(); }, 0));
    if (document.fonts && document.fonts.load && !document.fonts.check('800 20px "Big Shoulders Text"')) {
      Promise.all([document.fonts.load('800 20px "Big Shoulders Text"'), document.fonts.load('900 20px "Big Shoulders Display"')]).then(() => { if (gestopt || fase === 'speelt') return; bakNu(true); }).catch(() => {});
    }

    // ---------------------------------------------------------------- hervatten
    function toon(r) {
      if (fase === 'speelt') return;
      if (!r || !r.zicht || r.status !== 'klaar') return;
      ronde = r; vorige = r;
      laatsteX = r.inzet > 0 ? r.uit / r.inzet : 0;
      spel.rust(r);
      stilTekenen();
      afronden(r, { nieuw: false });
      const z = r.zicht;
      const bonus = z.stappen && (z.stappen.bonus || z.stappen.gratis || z.stappen.munten);
      api.info((bonus ? 'Je bonus van daarnet: ' : 'Je uitslag van daarnet: ') + (r.uit > 0 ? bedrag(r.uit) + ' terug.' : 'geen winst.'));
    }

    return {
      toon(r) { toon(r); },
      toets,
      uitleg: { tabel: () => spel.tabel(inzet) },
      limieten() { maakTreden(); if (!treden.includes(inzet)) inzet = treden.filter(c => c <= inzet).pop() || treden[0]; tekenBalk(); },
      stop() {
        gestopt = true;
        clearTimeout(autoTimer);
        auto = null;
        if (film) film.versnel(2);
        klankStop();
        brd.weg();
        w.removeEventListener('pointerup', opUp); w.removeEventListener('pointercancel', opUp);
        w.removeEventListener('resize', opResize);
      },
      // voor de tests
      _: { fase: () => fase, bord: brd, inzet: () => inzet, treden: () => treden.slice(), auto: () => auto, ronde: () => ronde, spel, zetInzet, versnel, draai,
        x: () => laatsteX, startAuto }
    };
  }

  // ---------------------------------------------------------------- tekenen: licht van linksboven, harde schaduw, geen vervaging
  // Alles in een vak van 100 × 100; de spellen schalen. Path2D neemt svg-paden.
  const P = d => new Path2D(d);
  const verf = {
    P,
    // vlak met licht van linksboven: verloop licht → basis → donker, omtrek in de donkerste toon
    glans(x, pad, k, o) {
      o = o || {};
      const g = x.createLinearGradient(o.x0 != null ? o.x0 : 15, o.y0 != null ? o.y0 : 10, o.x1 != null ? o.x1 : 80, o.y1 != null ? o.y1 : 95);
      g.addColorStop(0, k[0]); g.addColorStop(0.45, k[1]); g.addColorStop(1, k[2]);
      x.fillStyle = g;
      x.fill(pad, o.regel || 'nonzero');
      if (o.lijn !== 0) { x.lineWidth = o.lijn || 2.6; x.strokeStyle = k[3] || k[2]; x.lineJoin = 'round'; x.stroke(pad); }
    },
    // harde slagschaduw naar rechtsonder, twee tinten
    slag(x, pad, dx, dy, a) {
      x.save(); x.fillStyle = '#000';
      x.globalAlpha = (a || 0.3) * 0.6; x.translate(dx + 1.5, dy + 1.5); x.fill(pad);
      x.globalAlpha = a || 0.3; x.translate(-1.5, -1.5); x.fill(pad);
      x.restore();
    },
    // glimlicht: een witte veeg linksboven
    glim(x, cx, cy, rx, ry, rot, a) {
      x.save(); x.globalAlpha = a == null ? 0.55 : a; x.fillStyle = '#fff';
      x.beginPath(); x.ellipse(cx, cy, rx, ry, rot || -0.6, 0, Math.PI * 2); x.fill(); x.restore();
    },
    rond(x, cx, cy, r) { const p = new Path2D(); p.arc(cx, cy, r, 0, Math.PI * 2); return p; },
    rechthoek(x0, y0, b, hg, r) {
      const p = new Path2D();
      p.moveTo(x0 + r, y0); p.arcTo(x0 + b, y0, x0 + b, y0 + hg, r); p.arcTo(x0 + b, y0 + hg, x0, y0 + hg, r);
      p.arcTo(x0, y0 + hg, x0, y0, r); p.arcTo(x0, y0, x0 + b, y0, r); p.closePath();
      return p;
    },
    // tekst met een donkere rand (labels op het doek)
    tekst(x, t, cx, cy, o) {
      x.save();
      x.font = o.font; x.textAlign = 'center'; x.textBaseline = 'middle';
      if (o.rand) { x.lineWidth = o.randDik || 4; x.strokeStyle = o.rand; x.lineJoin = 'round'; x.strokeText(t, cx, cy); }
      x.fillStyle = o.kleur; x.fillText(t, cx, cy);
      x.restore();
    }
  };
  // een sprite bakken: vak van cel × cel (css px) op dpr, het spel tekent in 100 × 100
  function sprite(b, cel, teken, schaal) {
    const d = b.doek(cel, cel);
    d.ctx.save();
    d.ctx.scale(cel / 100, cel / 100);
    if (schaal) { d.ctx.translate(50, 50); d.ctx.scale(schaal, schaal); d.ctx.translate(-50, -50); }
    teken(d.ctx);
    d.ctx.restore();
    return d.doek;
  }
  // veeg: dezelfde sprite een paar keer verschoven met lage dekking (beweging zonder filter)
  function veeg(b, cel, scherp) {
    const d = b.doek(cel, cel);
    const n = 6;
    for (let i = 0; i < n; i++) {
      d.ctx.globalAlpha = i === Math.floor(n / 2) ? 0.42 : 0.22;
      d.ctx.drawImage(scherp, 0, (i - n / 2) * cel * 0.075, cel, cel);
    }
    return d.doek;
  }

  // ---------------------------------------------------------------- rollenspel: rollen in een venster (Visdief, Draak)
  // o = {kolommen, rijen, cel, gat, x0, y0, vul(rol, i) → code}. Rollen kunnen breder zijn (Draak: reus over 3 rollen).
  function rollenBord(api, o) {
    const B = {
      o, rollen: [], markeer: null,
      maak(def) {
        // def: [{kol, breed, n, celH}] (standaard: één rol per kolom)
        B.rollen = (def || Array.from({ length: o.kolommen }, (_, k) => ({ kol: k, breed: 1, n: o.rijen, celH: o.cel }))).map((d, r) => {
          const rol = new Rol(d.n, i => o.vul(d, r, i));
          Object.assign(rol, d);
          return rol;
        });
        return B.rollen;
      },
      x(kol) { return o.x0 + kol * (o.cel + o.gat); },
      breed(rol) { return rol.breed * o.cel + (rol.breed - 1) * o.gat; },
      midden(i) { const k = Math.floor(i / o.rijen), r = i % o.rijen; return [B.x(k) + o.cel / 2, o.y0 + r * o.cel + o.cel / 2]; },
      begin(k) { const T = api.tempo(); B.rollen.forEach((rol, r) => { rol.start(k + r * 25, T); }); },
      // alle rollen naar de uitkomst; codes per rol; geeft een belofte die klaar is als de laatste stilstaat
      async stop(F, codesPer, opties) {
        opties = opties || {};
        const T = api.tempo();
        const k = api.klok();
        const t0 = Math.max(k + 40, (B.rollen[0].t0 || k) + T.min);
        let eind = k;
        const nu = w.performance.now();
        B.rollen.forEach((rol, r) => {
          const ts = rol.stop(k, t0 + r * T.na, codesPer[r], T);
          eind = Math.max(eind, ts + 120);
          if (!F.niveau) api.klank(opties.klank || 'rol', nu + (ts - k), { n: r });
          if (opties.bijStop) opties.bijStop(r, nu + (ts - k));
        });
        api.wek();
        if (F.niveau) { B.slam(); return; }
        await F.wacht(eind - k);
        B.slam();
      },
      slam() { for (const rol of B.rollen) rol.rust(); },
      zet(codesPer) { B.rollen.forEach((rol, r) => rol.zet(codesPer[r])); },
      update(k) { let b = false; for (const rol of B.rollen) b = rol.update(k) || b; return b; },
      stil() { return B.rollen.every(r => r.fase === 'rust'); },
      // teken de rollen; spr(code, veeg, rol) → doek; extra(ctx, code, x, y, maat, rol, i) na elke cel
      teken(x, spr, extra) {
        const m = B.markeer;
        for (const rol of B.rollen) {
          const rx = B.x(rol.kol), rb = B.breed(rol), ch = rol.celH;
          x.save();
          x.beginPath(); x.rect(rx - 2, o.y0, rb + 4, rol.n * ch); x.clip();
          const snel = Math.abs(rol.v) > 7;
          for (const c of rol.zichtbaar()) {
            const y = o.y0 + c.dy * ch;
            const doek = spr(c.code, snel, rol);
            if (doek) x.drawImage(doek, rx, y, rb, ch);
            if (!snel && extra) extra(x, c.code, rx, y, rb, rol, c);
          }
          x.restore();
        }
        if (m && B.stil()) B.tekenMarkeer(x, m);
      },
      // winst laten zien: andere cellen donkerder, winnende cellen met een rand, lijnen als lijn
      tekenMarkeer(x, m) {
        const feest = m.stijl === 'feest';
        const kleur = feest ? '#F6D27A' : '#E8E2D4';
        x.save();
        if (m.cellen && m.cellen.size) {
          x.fillStyle = 'rgba(6,4,10,.5)';
          for (let i = 0; i < o.kolommen * o.rijen; i++) {
            if (m.cellen.has(i)) continue;
            const k = Math.floor(i / o.rijen), r = i % o.rijen;
            x.fillRect(B.x(k), o.y0 + r * o.cel, o.cel, o.cel);
          }
        }
        if (m.lijnen) {
          const KL = ['#F6D27A', '#7FE0FF', '#FF8FB1', '#9CF08A', '#FFB45C', '#C9A6FF', '#5CF2D0', '#FF6B6B', '#B5F5FF', '#FFE08A'];
          m.lijnen.forEach((lw, j) => {
            const L = o.lijnen[lw.l];
            x.beginPath();
            for (let c = 0; c < o.kolommen; c++) {
              const px = B.x(c) + o.cel / 2, py = o.y0 + L[c] * o.cel + o.cel / 2;
              if (c === 0) x.moveTo(B.x(0) - o.gat - 2, py);
              x.lineTo(px, py);
            }
            x.lineTo(B.x(o.kolommen - 1) + o.cel + o.gat + 2, o.y0 + L[o.kolommen - 1] * o.cel + o.cel / 2);
            x.lineJoin = 'round'; x.lineCap = 'round';
            x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = Math.max(5, o.cel * 0.09); x.stroke();
            x.strokeStyle = feest ? KL[j % KL.length] : 'rgba(232,226,212,.9)'; x.lineWidth = Math.max(2.5, o.cel * 0.045); x.stroke();
          });
        }
        if (m.cellen) {
          x.lineWidth = Math.max(2, o.cel * 0.045);
          for (const i of m.cellen) {
            const k = Math.floor(i / o.rijen), r = i % o.rijen;
            const p = verf.rechthoek(B.x(k) + 2, o.y0 + r * o.cel + 2, o.cel - 4, o.cel - 4, o.cel * 0.14);
            x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = Math.max(4, o.cel * 0.075); x.stroke(p);
            x.strokeStyle = kleur; x.lineWidth = Math.max(2, o.cel * 0.04); x.stroke(p);
          }
        }
        x.restore();
      }
    };
    return B;
  }

  C.slot = { maak, Film, Rol, lijnen, bedrag, TEMPO, klank, RECEPT, bouw, zaadVan, hash3, kiesGewicht, verf, sprite, veeg, rollenBord };
})(globalThis);
