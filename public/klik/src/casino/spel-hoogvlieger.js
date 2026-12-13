/* casino/spel-hoogvlieger.js (M4-S Hoogvlieger, ontwerp 07 v2 §2.4, §4.5 en §8): uitstappen voor de knal.
 *
 * Het casino speelt alleen met spelgeld; er wordt nergens om echt geld gespeeld.
 *
 * De server trekt het knalpunt bij de start en houdt het bij zich. De browser kent alleen t_start, het venster en de klok
 * van de server; hij tekent m(t) = e^(0,12·t) vanaf t_start, iets achter op de server (de tijd van het antwoord telt niet
 * mee), zodat het getal op je scherm nooit hoger is dan wat de server rekent. Uitstappen stuurt `x_gezien`: de server neemt
 * min(x_gezien, m(t_a)) en wint alleen als het verzoek binnen het venster W na de knal aankomt. Het knalbericht komt pas
 * na t_knal + W (lange vraag `wacht`), dus wie de afloop afwacht is altijd te laat. Automatisch uitstappen staat altijd aan.
 *
 * Beeld: één canvas (bord.js) met nachtlucht, sterren, wolken en de skyline die wegzakken terwijl je stijgt, de curve als pad
 * van 64 punten en het vliegtuigje erop; de lucht kleurt van nachtblauw naar dieprood als de teller oploopt. De teller
 * (56 px) staat in de DOM. "Uitstappen" reageert bij pointerdown: in dezelfde handler staat het getal stil en verandert de knop.
 * Tussen twee vluchten draait er niets: 0 animatiebeelden.
 *
 * Toetsen: spatie of Enter = opstijgen en uitstappen (bij automatisch spelen: stoppen), A = automatisch, − en + (of pijl
 * omlaag en omhoog) de inzet.
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const C = OW.casino;
  const { h } = OW;
  const geld = c => OW.geld.tekst(c, c % 100 ? { centen: true } : { soort: 'gewoon' });
  const maal = x100 => (x100 / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '×';
  const H = () => C.data.v1.hoogvlieger;
  const GROEI = () => H().groeiPer100 / 100;
  const xOp = tMs => (tMs <= 0 ? 100 : Math.floor(100 * Math.exp(GROEI() * tMs / 1000)));
  const tijdVan = x100 => 1000 * Math.log(x100 / 100) / GROEI();
  const REM_MS = 4000;
  const PRESETS = [150, 200, 300, 500, 1000, 10000];

  C.spel('hoogvlieger', { maak });
  // de drie luchten (rust, spanning, gevaar) als rgb per kleurstop
  const hex = h6 => [1, 3, 5].map(i => parseInt(h6.slice(i, i + 2), 16));
  const LUCHT = [['#060B1C', '#0D1838', '#1C2550', '#2B2A55'], ['#0A0820', '#1E1240', '#45205A', '#7A3058'], ['#12060E', '#3A0E1E', '#7A1E24', '#D0562A']].map(l => l.map(hex));
  const BAK = new Map();
  const RTT = [];                           // gemeten rondreistijden (ms), over vluchten heen

  const KLANK = {
    'hv.stijg': (t, o, g) => { g.geruis(t, 1.4, { soort: 'lowpass', freq: 380, sterkte: 0.22, aan: 0.35 }); g.toon(t, 70, 1.4, { vorm: 'sawtooth', naar: 140, sterkte: 0.05, aan: 0.3 }); },
    'hv.tik': (t, o, g) => { const f = 420 * Math.pow(2, Math.min(2.6, (o && o.toon) || 0)); g.toon(t, f, 0.07, { vorm: 'triangle', sterkte: 0.09 }); g.geruis(t, 0.02, { freq: f * 3, q: 5, sterkte: 0.04 }); },
    'hv.uit': (t, o, g) => { g.geruis(t, 0.05, { freq: 3200, q: 2, sterkte: 0.25 }); g.toon(t, 660, 0.12, { vorm: 'square', sterkte: 0.05 }); },
    'hv.knal': (t, o, g) => { g.geruis(t, 1.2, { soort: 'lowpass', freq: 900, sterkte: 0.55, aan: 0.003 }); g.toon(t, 110, 0.9, { vorm: 'sine', naar: 30, sterkte: 0.45 }); g.geruis(t, 0.3, { freq: 3000, q: 0.7, sterkte: 0.2 }); }
  };
  const TERUG = { 'hv.stijg': 'draai', 'hv.tik': 'bal', 'hv.uit': 'fiche', 'hv.knal': 'fout' };
  let aangemeld = false;
  function meldKlanken() {
    if (aangemeld || typeof C.geluid.klank !== 'function') return;
    for (const n in KLANK) C.geluid.klank(n, KLANK[n]);
    aangemeld = true;
  }
  // rtt meten zonder spel: één kleine vraag naar de server bij het openen
  function meetRtt() {
    const t = w.performance.now();
    fetch('/api/gezond', { cache: 'no-store', credentials: 'same-origin' }).then(() => { RTT.push(w.performance.now() - t); }).catch(() => {});
  }
  function rttP90() {
    if (!RTT.length) return 0;
    const s = RTT.slice(-20).sort((a, b) => a - b);
    return Math.round(s[Math.min(s.length - 1, Math.floor(s.length * 0.9))]);
  }

  function maak(schil) {
    meldKlanken();
    if (RTT.length < 3) meetRtt();
    const vk = schil.voorkeur();
    const eigen = typeof C.geluid.klank === 'function';
    const klank = (n, o) => schil.geluid.speel(eigen ? n : TERUG[n], o);
    const klankOp = (n, tPerf, o) => schil.geluid.plan(eigen ? n : TERUG[n], tPerf, o);
    const breed = () => !!(w.matchMedia && w.matchMedia('(min-width: 1024px)').matches);

    // ---------------------------------------------------------------- toestand
    let fase = 'rust';                     // rust · start · vlucht · uit · klaar
    let ronde = null;
    let t0 = 0;                            // performance.now() op t_start
    let xVast = null;                      // het getal staat stil (uitgestapt of geknald)
    let knal = null;                       // knalpunt na afloop (honderdsten)
    let doel = Number.isSafeInteger(vk.doel) && vk.doel >= H().minUit && vk.doel <= H().maxDoel ? vk.doel : H().standaardDoel;
    let inzet = Number.isSafeInteger(vk.inzet) ? vk.inzet : 0;
    let laatsteStart = -1e9;
    const strook = Array.isArray(vk.knal) ? vk.knal.filter(Number.isSafeInteger).slice(0, 20) : [];
    let gestopt = false;
    let remTimer = 0;
    let auto = null, autoTimer = 0;        // automatisch spelen: {over, grens}, zoals bij de slots (hooguit 25 rondes)

    function limieten() {
      let l = schil.limieten();
      if (!l) {
        try {
          const xp = (w.T && w.T.tegoed && w.T.tegoed.xp) || 0;
          l = C.data.limieten(Math.max(OW.regels.rangen.stand(xp).rang, 2), OW.regels.lid.tier((w.T && w.T.tier) || 0));
        } catch (e) { l = { minInzet: 100, maxInzet: { hoogvlieger: 1000 } }; }
      }
      return { min: l.minInzet, max: l.maxInzet.hoogvlieger };
    }
    function treden() { const L = limieten(); const t = C.data.LADDER.map(e => e * 100).filter(c => c >= L.min && c <= L.max); return t.length ? t : [L.min]; }
    function zetInzet(c) { const t = treden(); if (!t.includes(c)) c = t.filter(x => x <= c).pop() || t[0]; inzet = c; vk.inzet = c; }
    zetInzet(inzet || treden()[0]);   // begin op de laagste inzet, zoals elk spel

    // ---------------------------------------------------------------- opbouw
    OW.morph(schil.veld, h`<div class="hv" data-fase="rust">
      <ol class="hv__strook" data-strook aria-label="Laatste knalpunten"></ol>
      <div class="hv__lucht" data-lucht>
        <canvas class="hv__doek" data-doek></canvas>
        <div class="hv__teller" data-tellerblok>
          <p class="hv__getal getal" data-teller aria-hidden="true">1,00×</p>
          <p class="hv__onder" data-onder></p>
        </div>
      </div>
    </div>`.html);
    OW.morph(schil.balk, h`<div class="hv-balk">
      <div class="hv-balk__inzet" data-rust>
        <button type="button" class="hv-balk__stap" data-hv="lager" aria-label="Lagere inzet">−</button>
        <p class="hv-balk__bedrag"><span>Inzet</span><b class="getal" data-inzet></b></p>
        <button type="button" class="hv-balk__stap" data-hv="hoger" aria-label="Hogere inzet">+</button>
      </div>
      <button type="button" class="hv-balk__auto" data-hv="auto" data-rust2 aria-haspopup="dialog"><span data-autot>Auto</span><b class="getal" data-auto></b></button>
      <button type="button" class="knop knop--hoofd knop--groot hv-balk__hoofd" data-hv="hoofd"><span class="hv-balk__woord" data-woord>Opstijgen</span><span class="hv-balk__geld getal" data-geld></span></button>
    </div>`.html);
    const q = s => schil.veld.querySelector(s);
    const el = {
      hv: q('.hv'), strook: q('[data-strook]'), lucht: q('[data-lucht]'), doek: q('[data-doek]'), teller: q('[data-teller]'), onder: q('[data-onder]'),
      rust: schil.balk.querySelector('[data-rust]'), auto: schil.balk.querySelector('[data-rust2]'), autoW: schil.balk.querySelector('[data-auto]'), autoT: schil.balk.querySelector('[data-autot]'),
      inzet: schil.balk.querySelector('[data-inzet]'), hoofd: schil.balk.querySelector('[data-hv="hoofd"]'), woord: schil.balk.querySelector('[data-woord]'),
      geld: schil.balk.querySelector('[data-geld]'), lager: schil.balk.querySelector('[data-hv="lager"]'), hoger: schil.balk.querySelector('[data-hv="hoger"]')
    };

    // ---------------------------------------------------------------- het doek
    function maatNu() {
      const r = el.lucht.getBoundingClientRect();
      const b = Math.max(300, Math.min(breed() ? 1000 : 560, Math.floor(r.width)));
      const hh = Math.max(260, Math.min(breed() ? 600 : 680, Math.floor(r.height)));
      return [b, hh];
    }
    let [B, HO] = [390, 300];
    const brd = C.bord(el.doek, { breed: B, hoog: HO, maxDpr: 1.5, update, teken, naarEind: () => {}, opMaatWissel: () => bakNu() });
    let spr = null;

    function bak() {
      // drie luchten (rust, spanning, gevaar) om in elkaar over te laten lopen
      // (de drie luchten zijn verlopen met dezelfde stops: per beeld mengen we de kleuren en vullen één keer, zie LUCHT)
      // sterren: twee keer zo hoog als het doek, schuiven omlaag als je stijgt
      // (vroeger één doek van twee keer de hoogte; nu een lijst en zes kleine sterretjes, per beeld alleen de zichtbare: geen
      // samenstelling van een heel scherm met bijna alleen doorzichtige pixels)
      let z = 0x51ED27;
      const rnd = () => { z ^= z << 13; z ^= z >>> 17; z ^= z << 5; return (z >>> 0) / 4294967296; };
      const STRAAL = [0.7, 1.1, 1.6], STERKLEUR = ['#E8EEFF', '#FFE3B0'];
      const sterLijst = [];
      for (let i = 0; i < Math.round(B * HO / 900); i++) {
        const r = rnd() < 0.08 ? 2 : rnd() < 0.3 ? 1 : 0;
        const al = 0.35 + rnd() * 0.6, k = rnd() < 0.15 ? 1 : 0;
        sterLijst.push([rnd() * B, rnd() * HO * 2, r * 2 + k, al]);
      }
      sterLijst.sort((p, q) => p[1] - q[1]);
      const sterBeeld = [];
      for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) {
        const m = Math.ceil(STRAAL[r] + 1), d = brd.doek(m * 2, m * 2);
        d.ctx.fillStyle = STERKLEUR[k]; d.ctx.beginPath(); d.ctx.arc(m, m, STRAAL[r], 0, Math.PI * 2); d.ctx.fill();
        sterBeeld[r * 2 + k] = { doek: d.doek, m };
      }
      // wolken: losse vegen in drie tonen (licht van linksboven)
      const wolk = (bw) => {
        // platte wolkenbank: ellipsen in drie tonen, onderkant vlak, licht van linksboven
        const bh = bw * 0.34, d = brd.doek(bw, bh), x = d.ctx;
        const pts = [[0.2, 0.62, 0.16, 0.2], [0.38, 0.48, 0.2, 0.3], [0.58, 0.52, 0.19, 0.27], [0.76, 0.64, 0.15, 0.19], [0.48, 0.68, 0.34, 0.16]];
        const laag = (dx, dy, k, f) => { x.fillStyle = k; for (const p of pts) { x.beginPath(); x.ellipse(bw * p[0] + dx, bh * p[1] + dy, bw * p[2] * f, bh * p[3] * f, 0, 0, Math.PI * 2); x.fill(); } };
        laag(0, 0, 'rgba(38,44,84,.75)', 1);
        laag(-bw * 0.012, -bh * 0.05, 'rgba(78,86,140,.55)', 0.82);
        laag(-bw * 0.03, -bh * 0.12, 'rgba(140,150,205,.28)', 0.5);
        return d.doek;
      };
      // skyline: hoogbouw met verlichte ramen, een brug met tuien, water
      const sh = Math.round(HO * 0.42), sk = brd.doek(B, sh), k = sk.ctx;
      const torens = [[0.02, 0.38, 0.07], [0.09, 0.55, 0.06], [0.16, 0.3, 0.05], [0.62, 0.62, 0.06], [0.69, 0.82, 0.055], [0.75, 0.48, 0.07], [0.83, 0.7, 0.05], [0.9, 0.4, 0.08]];
      for (const [tx, th, tw] of torens) {
        const x0 = tx * B, wv = tw * B, hv = th * sh * 0.95, y0 = sh * 0.82 - hv;
        k.fillStyle = '#0A0D1A'; k.fillRect(x0, y0, wv, hv);
        k.fillStyle = '#151A30'; k.fillRect(x0, y0, wv * 0.35, hv);            // lichte kant links
        k.fillStyle = 'rgba(140,160,220,.25)'; k.fillRect(x0, y0, 1.2, hv);    // randlicht
        for (let ry = y0 + 6; ry < sh * 0.8; ry += 7) for (let rx = x0 + 3; rx < x0 + wv - 3; rx += 5) {
          if (rnd() < 0.36) { k.fillStyle = rnd() < 0.7 ? 'rgba(255,205,120,.85)' : 'rgba(170,210,255,.7)'; k.fillRect(rx, ry, 2, 3); }
        }
      }
      // de brug: een pyloon met een knik en tuien
      const px = B * 0.4, top = sh * 0.12, dek = sh * 0.7;
      k.strokeStyle = '#2C3456'; k.lineWidth = 3;
      k.beginPath(); k.moveTo(px - 6, dek); k.lineTo(px + 2, top + 18); k.lineTo(px - 3, top); k.stroke();
      k.strokeStyle = 'rgba(200,210,255,.35)'; k.lineWidth = 0.8;
      for (let i = 1; i <= 8; i++) { k.beginPath(); k.moveTo(px + 1, top + 8 + i * 3); k.lineTo(px - i * B * 0.022, dek); k.stroke(); k.beginPath(); k.moveTo(px + 1, top + 8 + i * 3); k.lineTo(px + i * B * 0.025, dek); k.stroke(); }
      k.fillStyle = '#0B0F20'; k.fillRect(B * 0.2, dek, B * 0.42, 3);
      k.fillStyle = 'rgba(255,214,140,.9)'; for (let i = 0; i < 14; i++) k.fillRect(B * 0.21 + i * B * 0.029, dek - 1, 1.5, 1.5);
      // water met spiegeling
      const wg = k.createLinearGradient(0, sh * 0.82, 0, sh); wg.addColorStop(0, '#0B1230'); wg.addColorStop(1, '#04060F');
      k.fillStyle = wg; k.fillRect(0, sh * 0.82, B, sh * 0.18);
      for (let i = 0; i < 40; i++) { k.fillStyle = rnd() < 0.6 ? 'rgba(255,205,120,.35)' : 'rgba(150,180,255,.25)'; k.fillRect(rnd() * B, sh * 0.84 + rnd() * sh * 0.14, 4 + rnd() * 10, 1); }
      // het vliegtuigje: romp, raampjes, staart, rode streep; licht van linksboven
      const pw = 64, ph = 30, vl = brd.doek(pw, ph), v = vl.ctx;
      v.translate(4, 4);
      const romp = v.createLinearGradient(0, 4, 0, 18); romp.addColorStop(0, '#FFF4DA'); romp.addColorStop(0.5, '#E3CFA6'); romp.addColorStop(1, '#8F7A55');
      v.beginPath(); v.moveTo(2, 12); v.quadraticCurveTo(4, 5, 16, 5); v.lineTo(46, 5); v.quadraticCurveTo(57, 6, 57, 11); v.quadraticCurveTo(56, 16, 46, 17); v.lineTo(10, 17); v.quadraticCurveTo(3, 17, 2, 12); v.closePath();
      v.fillStyle = romp; v.fill(); v.strokeStyle = '#4A3A22'; v.lineWidth = 1.2; v.stroke();
      v.fillStyle = '#B3202C'; v.fillRect(8, 11, 42, 2.4);
      v.beginPath(); v.moveTo(4, 9); v.lineTo(0, -1); v.lineTo(9, -1); v.lineTo(14, 7); v.closePath(); v.fillStyle = '#B3202C'; v.fill(); v.strokeStyle = '#5A0E14'; v.stroke();
      v.beginPath(); v.moveTo(22, 13); v.lineTo(36, 13); v.lineTo(30, 22); v.lineTo(20, 22); v.closePath(); v.fillStyle = '#C9B17E'; v.fill(); v.strokeStyle = '#4A3A22'; v.stroke();
      v.fillStyle = '#FFD98A'; for (let i = 0; i < 5; i++) v.fillRect(19 + i * 5, 7, 2.6, 2.6);
      v.beginPath(); v.moveTo(47, 6.5); v.quadraticCurveTo(54, 7, 55, 10); v.lineTo(47, 10); v.closePath(); v.fillStyle = '#2C4A7A'; v.fill();
      v.strokeStyle = 'rgba(255,255,255,.8)'; v.lineWidth = 1; v.beginPath(); v.moveTo(14, 5.6); v.lineTo(44, 5.6); v.stroke();
      // rookwolkje en vonk
      const rook = brd.doek(24, 24), r = rook.ctx;
      r.beginPath(); r.arc(12, 12, 10, 0, Math.PI * 2); r.fillStyle = 'rgba(190,190,210,.55)'; r.fill();
      r.beginPath(); r.arc(9, 9, 6, 0, Math.PI * 2); r.fillStyle = 'rgba(235,235,250,.45)'; r.fill();
      const vuur = brd.doek(80, 80), f = vuur.ctx;
      const fg = f.createRadialGradient(40, 40, 0, 40, 40, 40); fg.addColorStop(0, 'rgba(255,250,210,1)'); fg.addColorStop(0.25, 'rgba(255,190,80,.95)'); fg.addColorStop(0.6, 'rgba(220,60,30,.55)'); fg.addColorStop(1, 'rgba(120,10,10,0)');
      f.fillStyle = fg; f.fillRect(0, 0, 80, 80);
      spr = { sterren: sterLijst, sterBeeld, wolk: [wolk(Math.round(B * 0.42)), wolk(Math.round(B * 0.3))], sky: sk.doek, skyH: sh, vlieg: vl.doek, vw: pw, vh: ph, rook: rook.doek, vuur: vuur.doek };
    }

    // ---------------------------------------------------------------- beweging
    const L = () => 34, Rm = () => 18, Bm = () => 26, Tm = () => 18;
    let laatsteTik = 0, tikIdx = 0;
    const TIKKEN = (() => { const t = []; for (let x = 110; x <= 200; x += 10) t.push(x); for (let x = 225; x <= 500; x += 25) t.push(x); for (let x = 600; x <= 2000; x += 100) t.push(x); for (let x = 2500; x <= 100000; x += x < 10000 ? 500 : 5000) t.push(x); return t; })();
    let knalT = null;                      // perf-tijd van de knal in beeld
    let uitT = null;                       // perf-tijd van uitstappen in beeld
    const rookSpoor = [];                  // [tPerf, x, y] laatste plekken van de staart
    function xNu(tp) {
      if (xVast != null) return xVast;
      if (fase === 'start' || !t0) return 100;
      return Math.min(doel, xOp(tp - t0));
    }
    function update() {
      const tp = w.performance.now();
      if (fase === 'vlucht') {
        const x = xNu(tp);
        tekenTeller(x);
        // geluid: de volgende mijlpaal op de audioklok, 150 ms vooruit
        while (tikIdx < TIKKEN.length && TIKKEN[tikIdx] <= x) tikIdx++;
        const volg = TIKKEN[tikIdx];
        if (volg && volg <= doel && laatsteTik !== volg) {
          const tv = t0 + tijdVan(volg);
          if (tv - tp < 150) { laatsteTik = volg; klankOp('hv.tik', tv, { toon: Math.log2(volg / 100) }); }
        }
        return true;
      }
      if (fase === 'start') return true;
      // na afloop: nog even nabewegen (knal, wegvliegen), dan stil
      const na = knalT != null ? tp - knalT : uitT != null ? tp - uitT : 1e9;
      return na < 1400;
    }
    let laatsteTekst = '';
    function tekenTeller(x) {
      const t = maal(x);
      if (t !== laatsteTekst) {
        el.teller.textContent = t;
        if (Math.floor(x / 100) !== Math.floor(parseFloat(laatsteTekst.replace(',', '.')) || 1) && x >= 200 && el.teller.animate && !schil.minderBeweging()) {
          el.teller.animate([{ transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 180, easing: 'ease-out' });
        }
        laatsteTekst = t;
        if (fase === 'vlucht') el.geld.textContent = geld(Math.floor(inzet * x / 100));
        el.tellerKlas = x >= 1000 ? 'heet' : x >= 500 ? 'warm' : x >= 200 ? 'goud' : '';
        if (el.teller.getAttribute('data-k') !== el.tellerKlas) el.teller.setAttribute('data-k', el.tellerKlas);
      }
    }
    let vulVerloop = null;
    const luchtCache = new Map();
    function luchtVerloop(x, i2, i3) {
      const sl = i2 * 65 + i3;
      let g = luchtCache.get(sl);
      if (g && g.HO === HO) return g.g;
      const a2 = i2 / 64, a3 = i3 / 64;
      const v = x.createLinearGradient(0, 0, 0, HO);
      for (let i = 0; i < 4; i++) {
        const k = [0, 1, 2].map(c => { let t = LUCHT[0][i][c]; t = t + (LUCHT[1][i][c] - t) * a2; t = t + (LUCHT[2][i][c] - t) * a3; return Math.round(t); });
        v.addColorStop(i / 3, `rgb(${k[0]},${k[1]},${k[2]})`);
      }
      luchtCache.set(sl, { g: v, HO });
      return v;
    }
    function tekenSterren(x, dy) {
      for (const [sx, sy, soort, al] of spr.sterren) {
        const y = sy + dy;
        if (y < -3) continue;
        if (y > HO + 3) break;                     // de lijst staat op hoogte
        const b = spr.sterBeeld[soort];
        x.globalAlpha = al; x.drawImage(b.doek, sx - b.m, y - b.m, b.m * 2, b.m * 2);
      }
    }
    function teken(x) {
      if (!spr) { x.fillStyle = '#0D1838'; x.fillRect(0, 0, B, HO); return; }
      const tp = w.performance.now();
      const xm = fase === 'klaar' && knal != null && knalT == null && uitT == null ? (xVast || knal) : xNu(tp);
      // tijd in beeld: tot de knal of tot uitstappen
      const tv = Math.max(0, tijdVan(xm));
      const span = Math.min(1, Math.log(xm / 100) / Math.log(20));
      // lucht: rust → spanning → gevaar. Vroeger drie lagen over elkaar; nu dezelfde menging per kleurstop en één vulling
      // (alle drie verlopen hebben stops op 0, 1/3, 2/3 en 1, dus het beeld is gelijk)
      // De verlopen staan in een cache per stap van 1/64 (niet elk beeld een nieuw verloop; het verschil is niet te zien).
      const a2 = span > 0 ? Math.min(1, span * 2) : 0, a3 = span > 0.5 ? Math.min(1, (span - 0.5) * 2) : 0;
      x.fillStyle = luchtVerloop(x, Math.round(a2 * 64), Math.round(a3 * 64)); x.fillRect(0, 0, B, HO);
      // hoogte: sterren en wolken zakken, de skyline verdwijnt onderin
      const hoogte = tv * 26;
      const so = hoogte * 0.6 % HO;
      tekenSterren(x, so - HO);
      if (so > 0) tekenSterren(x, so - HO * 3);
      x.globalAlpha = 1;
      const w1 = spr.wolk[0], w2 = spr.wolk[1];
      const wy1 = (HO * 0.2 + hoogte * 1.4) % (HO * 1.6) - HO * 0.3, wx1 = (B * 0.6 - hoogte * 0.5) % (B * 1.4);
      x.drawImage(w1, (wx1 + B * 1.4) % (B * 1.4) - B * 0.4, wy1, B * 0.42, B * 0.143);
      const wy2 = (HO * 0.5 + hoogte * 1.9) % (HO * 1.6) - HO * 0.3;
      x.drawImage(w2, (B * 0.15 - hoogte * 0.8 % (B * 1.3) + B * 1.3) % (B * 1.3) - B * 0.3, wy2, B * 0.3, B * 0.102);
      const skyY = HO - spr.skyH + Math.min(spr.skyH, hoogte * 1.2);
      if (skyY < HO) x.drawImage(spr.sky, 0, skyY, B, spr.skyH);
      // rasterlijnen met labels
      const W = B - L() - Rm(), Hh = HO - Tm() - Bm();
      const Tmax = Math.max(6000, tv * 1.22), Ymax = Math.max(180, xm * 1.3);
      const px = t => L() + t / Tmax * W, py = m => HO - Bm() - (m - 100) / (Ymax - 100) * Hh;
      const stap = Ymax > 4000 ? 1000 : Ymax > 1500 ? 500 : Ymax > 700 ? 200 : Ymax > 350 ? 100 : 50;
      x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1;
      for (let m = 100 + stap; m < Ymax; m += stap) {
        const y = Math.round(py(m)) + 0.5;
        x.beginPath(); x.moveTo(L(), y); x.lineTo(B - Rm(), y); x.stroke();
        const lab = brd.label(maal(m), { font: '600 11px system-ui, sans-serif', kleur: 'rgba(230,225,255,.55)', hoog: 14 });
        x.drawImage(lab.doek, 2, y - 7, lab.breed, lab.hoog);
      }
      if (fase === 'rust' || (fase === 'start')) {
        // op de startbaan
        tekenVlieg(x, px(0) + 8, py(100) - 6, -0.06, 1);
        return;
      }
      // de curve: 64 punten van 0 tot nu
      const n = 64;
      x.beginPath();
      x.moveTo(px(0), py(100));
      for (let i = 1; i <= n; i++) { const t = tv * i / n; x.lineTo(px(t), py(Math.min(xm, 100 * Math.exp(GROEI() * t / 1000)))); }
      const ex = px(tv), ey = py(xm);
      x.save();
      x.lineTo(ex, HO - Bm()); x.lineTo(px(0), HO - Bm()); x.closePath();
      // één vast verloop van 0 tot 1, met de transformatie op de plek gezet (het pad ligt al vast): hetzelfde beeld, geen
      // nieuw verloop per beeld
      if (!vulVerloop) vulVerloop = ['246,200,110', '200,60,40'].map(kl => { const g = x.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, `rgba(${kl},.38)`); g.addColorStop(1, `rgba(${kl},0)`); return g; });
      x.translate(0, ey); x.scale(1, Math.max(1, HO - Bm() - ey));
      x.fillStyle = vulVerloop[knalT != null ? 1 : 0]; x.fill();
      x.restore();
      x.beginPath(); x.moveTo(px(0), py(100));
      for (let i = 1; i <= n; i++) { const t = tv * i / n; x.lineTo(px(t), py(Math.min(xm, 100 * Math.exp(GROEI() * t / 1000)))); }
      x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.35)'; x.stroke();
      x.lineWidth = 3.5; x.strokeStyle = knalT != null ? '#E2553A' : '#F6D27A'; x.stroke();
      x.lineWidth = 1.2; x.strokeStyle = 'rgba(255,250,230,.7)'; x.stroke();
      // snelheidsstrepen bij spanning
      if (span > 0.25 && fase === 'vlucht') {
        x.strokeStyle = `rgba(255,240,220,${Math.min(0.35, (span - 0.25) * 0.6)})`; x.lineWidth = 1;
        for (let i = 0; i < 9; i++) {
          const sy = (i * 53 + tp * 0.4) % (HO - 20) + 10, sx = (B - ((tp * (0.6 + i * 0.07) + i * 97) % (B + 120))) ;
          x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 40 + i * 4, sy); x.stroke();
        }
      }
      // richting van de curve aan het eind
      const dt = Math.max(16, tv * 0.02);
      const hoek = Math.atan2(py(Math.min(xm, 100 * Math.exp(GROEI() * tv / 1000))) - py(100 * Math.exp(GROEI() * (tv - dt) / 1000)), px(tv) - px(tv - dt));
      // rookspoor achter de staart
      if (fase === 'vlucht' && (!rookSpoor.length || tp - rookSpoor[rookSpoor.length - 1][0] > 70)) { rookSpoor.push([tp, ex, ey]); if (rookSpoor.length > 14) rookSpoor.shift(); }
      for (const [t, rx, ry] of rookSpoor) {
        const a = (tp - t) / 1000;
        if (a > 1) continue;
        const r = 4 + a * 12;
        x.globalAlpha = Math.max(0, 0.5 - a * 0.5);
        x.drawImage(spr.rook, rx - r - 10 - a * 30, ry - r + a * 8, r * 2, r * 2);
      }
      x.globalAlpha = 1;
      if (knalT != null) {
        const a = (tp - knalT) / 1000;
        // vuurbal, ringen en brokken die vallen
        const r = 20 + a * 140;
        x.globalAlpha = Math.max(0, 1 - a * 1.1); x.drawImage(spr.vuur, ex - r, ey - r, r * 2, r * 2);
        x.globalAlpha = Math.max(0, 0.8 - a); x.strokeStyle = '#FFE3A0'; x.lineWidth = 3; x.beginPath(); x.arc(ex, ey, 10 + a * 180, 0, Math.PI * 2); x.stroke();
        x.globalAlpha = Math.max(0, 1 - a * 0.8);
        for (let i = 0; i < 10; i++) {
          const ha = i * 0.628 + 0.3, v = 60 + (i % 3) * 45;
          const bx = ex + Math.cos(ha) * v * a, by = ey + Math.sin(ha) * v * a + 260 * a * a;
          x.fillStyle = i % 2 ? '#3A2E2A' : '#F2A452'; x.fillRect(bx - 2, by - 2, 4 + (i % 2) * 2, 3 + (i % 3));
        }
        x.globalAlpha = 1;
        if (a < 0.12) tekenVlieg(x, ex, ey, hoek, 1);
      } else if (uitT != null) {
        // uitgestapt: het toestel trekt op en vliegt het beeld uit, de curve blijft staan
        const a = (tp - uitT) / 1000;
        tekenVlieg(x, ex + a * a * 420, ey - a * a * 260, hoek - a * 0.6, Math.max(0, 1 - a * 0.6));
        // parachute met de buit
        const pa = Math.min(1, a * 2);
        x.globalAlpha = pa;
        const cx = ex - 10, cy = ey + 8 + a * 40;
        x.beginPath(); x.arc(cx, cy - 16, 13 * pa, Math.PI, 0); x.fillStyle = '#F6D27A'; x.fill(); x.strokeStyle = '#8A5F10'; x.lineWidth = 1.2; x.stroke();
        x.beginPath(); x.moveTo(cx - 12 * pa, cy - 16); x.lineTo(cx, cy); x.lineTo(cx + 12 * pa, cy - 16); x.strokeStyle = 'rgba(255,255,255,.7)'; x.stroke();
        x.fillStyle = '#E8E2D4'; x.fillRect(cx - 3, cy, 6, 6);
        x.globalAlpha = 1;
      } else tekenVlieg(x, ex, ey, hoek, 1);
    }
    function tekenVlieg(x, cx, cy, hoek, alfa) {
      if (alfa <= 0) return;
      const sch = B >= 700 ? 1.35 : 1.1;
      x.save(); x.globalAlpha = alfa; x.translate(cx, cy); x.rotate(Math.max(-0.62, Math.min(0.15, hoek))); x.scale(sch, sch);
      x.globalAlpha = alfa * 0.35; x.drawImage(spr.vlieg, -spr.vw + 18 + 4, -spr.vh / 2 + 6, spr.vw, spr.vh);   // schaduw
      x.globalAlpha = alfa; x.drawImage(spr.vlieg, -spr.vw + 18, -spr.vh / 2, spr.vw, spr.vh);
      x.restore();
    }
    function stil() { if (!brd.loopt()) teken(brd.ctx); }

    // ---------------------------------------------------------------- tekst en balk
    function tekenBalk() {
      el.hv.setAttribute('data-fase', fase);
      el.inzet.textContent = geld(inzet);
      el.autoW.textContent = doel >= 10000 ? (doel / 100).toLocaleString('nl-NL') + '×' : maal(doel);
      const t = treden();
      const vrij = fase === 'rust' || fase === 'klaar';
      el.rust.hidden = !vrij || !!auto; el.auto.hidden = !vrij;
      el.autoT.textContent = auto ? 'Stop' : 'Auto';
      el.auto.classList.toggle('is-aan', !!auto);
      el.lager.disabled = !vrij || inzet <= t[0];
      el.hoger.disabled = !vrij || inzet >= t[t.length - 1];
      el.hoofd.classList.toggle('is-uitstap', fase === 'vlucht' || fase === 'uit');
      if (vrij && auto) {
        el.woord.textContent = 'Automatisch stoppen'; el.geld.textContent = `nog ${auto.over} ${auto.over === 1 ? 'ronde' : 'rondes'}`; el.hoofd.disabled = false;
      } else if (vrij) {
        const wacht = Math.max(0, laatsteStart + REM_MS - w.performance.now());
        el.woord.textContent = wacht > 0 ? 'Wacht' : 'Opstijgen';   // kort: past naast de stapper op 390
        el.geld.textContent = geld(inzet);
        el.hoofd.disabled = wacht > 0;
        if (wacht > 0) { clearTimeout(remTimer); remTimer = setTimeout(() => { if (!gestopt) tekenBalk(); }, wacht + 20); }
      } else if (fase === 'start') {
        el.woord.textContent = 'Opstijgen…'; el.geld.textContent = geld(inzet); el.hoofd.disabled = true;
      } else if (fase === 'vlucht') {
        el.woord.textContent = 'Uitstappen'; el.hoofd.disabled = false;
      } else if (fase === 'uit') {
        el.woord.textContent = 'Uitgestapt op ' + maal(xVast); el.hoofd.disabled = true;
      }
    }
    function tekenStrook() {
      el.strook.replaceChildren();
      for (const c of strook) {
        const li = document.createElement('li');
        li.className = 'hv__k' + (c >= 1000 ? ' hv__k--paars' : c >= 200 ? ' hv__k--goud' : '');
        li.textContent = maal(c);
        el.strook.append(li);
      }
    }
    function zetOnder(t, soort) { el.onder.textContent = t || ''; el.onder.className = 'hv__onder' + (soort ? ' hv__onder--' + soort : ''); }

    // ---------------------------------------------------------------- verzoeken
    function neem(r) {
      if (typeof schil.neem === 'function') { schil.neem(r); return; }
      const s = C.schil.saldo;
      if (r && r.tegoed) { s.wit = r.tegoed.wit; s.zwart = r.tegoed.zwart; s.bekend = true; }
      if (r && typeof r.nog_te_zien === 'number') s.nts = r.nog_te_zien;
    }
    let wachtId = null;
    async function wacht(id) {
      if (wachtId === id) return;
      wachtId = id;
      while (!gestopt && ronde && ronde.ronde_id === id && fase !== 'klaar') {
        let r;
        try { r = await C.vraag(`/api/casino/ronde/${id}/wacht?stap=0`, undefined, { weg: () => gestopt }); } catch (e) {
          if (e.code === 'weg') break;
          await new Promise(z => setTimeout(z, 800));
          continue;
        }
        if (r && r.status === 'klaar' && ronde && ronde.ronde_id === id) { neem(r); afloop(r); break; }
      }
      if (wachtId === id) wachtId = null;
    }

    // ---------------------------------------------------------------- spelen
    async function opstijgen() {
      if (fase !== 'rust' && fase !== 'klaar') return;
      if (w.performance.now() - laatsteStart < REM_MS) return;
      if (inzet > schil.saldo()) { stopAuto(); schil.melding('Daar heb je niet genoeg spelgeld voor.', 'fout'); schil.geluid.speel('fout'); return; }
      fase = 'start';
      knal = null; xVast = null; knalT = null; uitT = null; rookSpoor.length = 0; tikIdx = 0; laatsteTik = 0; laatsteTekst = '';
      t0 = 0;
      el.teller.textContent = '1,00×'; el.teller.removeAttribute('data-k');
      zetOnder(`Automatisch uitstappen bij ${maal(doel)}`);
      schil.melding('');
      schil.toonSaldo(schil.saldo() - inzet);
      tekenBalk();
      klank('hv.stijg');
      if (!brd.loopt()) brd.start();
      vk.inzet = inzet; vk.doel = doel; schil.bewaar();
      const tStuur = w.performance.now();
      laatsteStart = tStuur;
      const r = await schil.ronde({ inzet, keuze: { doel, rtt: rttP90() } });
      const tAntw = w.performance.now();
      if (!r) { fase = 'rust'; schil.toonSaldo(null); laatsteStart = -1e9; stopAuto(); tekenBalk(); stil(); return; }
      RTT.push(tAntw - tStuur);
      if (r.spel !== 'hoogvlieger') return;
      toon(r, { nieuw: true, tAntw });
    }
    // vlucht hervatten of starten uit een Ronde; tAntw = performance.now() bij aankomst van het antwoord
    function vliegUit(r, tAntw) {
      const z = r.zicht || {};
      ronde = r;
      inzet = r.inzet;
      if (Number.isSafeInteger(z.doel)) doel = z.doel;
      // t0 zo dat het getal hier nooit voor loopt op de server: de reistijd van het antwoord telt niet mee
      t0 = tAntw - (z.t_srv - z.t_start);
      fase = 'vlucht';
      const nu = w.performance.now();
      tikIdx = 0; while (tikIdx < TIKKEN.length && TIKKEN[tikIdx] <= xOp(nu - t0)) tikIdx++;
      zetOnder(`Automatisch uitstappen bij ${maal(doel)}`);
      tekenBalk();
      el.geld.textContent = geld(Math.floor(inzet * xNu(nu) / 100));
      if (!brd.loopt()) brd.start();
      wacht(r.ronde_id);
    }
    async function uitstappen(tEvent) {
      if (fase !== 'vlucht' || !ronde) return;
      const tp = tEvent || w.performance.now();
      const x = xNu(tp);
      if (x < H().minUit) return;                                   // nog op de startbaan
      // in dezelfde handler: het getal staat stil en de knop verandert
      xVast = Math.min(x, doel);
      fase = 'uit';
      uitT = null;
      tekenTeller(xVast);
      tekenBalk();
      el.hoofd.classList.add('is-druk');
      klank('hv.uit');
      const lijf = { ronde_id: ronde.ronde_id, stap: 1, actie: 'uit', x_gezien: xVast };
      let r = null;
      if (!gestopt) r = await schil.actie(lijf);      // via de schil; bij een fout met ronde (al geknald) de stand van de server
      if (gestopt) return;
      if (r) {
        neem(r);
        if (r.status === 'klaar') afloop(r, xVast);
        else if (fase === 'uit') { xVast = null; fase = 'vlucht'; tekenBalk(); if (!brd.loopt()) brd.start(); schil.melding('Dat lukte niet. Probeer het nog eens.', 'fout'); }
      }
      // anders: de wachtlus brengt de uitslag (automatisch op het doel of geknald)
    }
    let afgelopen = null;
    function afloop(r, xGezien, hervat) {
      if (afgelopen === r.ronde_id) return;
      afgelopen = r.ronde_id;
      ronde = r;
      const z = r.zicht || {};
      knal = z.c;
      fase = 'klaar';
      const gewonnen = r.uit > 0 && z.x != null;
      const tp = w.performance.now();
      if (gewonnen) {
        xVast = z.x;
        uitT = hervat ? tp - 5000 : tp;
        knalT = null;
        tekenTeller(xVast);
        let zin = `Uitgestapt op ${maal(z.x)}, je krijgt ${geld(r.uit)}`;
        if (z.hoe === 'doel') zin = `Automatisch uitgestapt op ${maal(z.x)}, je krijgt ${geld(r.uit)}`;
        if (xGezien && z.x < xGezien) zin = `Uitgestapt op ${maal(z.x)}. Je verbinding liep iets achter.`;
        zetOnder(zin + ` · knal bij ${maal(knal)}`, 'winst');
        el.teller.setAttribute('data-k', 'winst');
      } else {
        xVast = knal;
        knalT = hervat ? tp - 5000 : tp;
        uitT = null;
        el.teller.textContent = maal(knal); laatsteTekst = el.teller.textContent;
        el.teller.setAttribute('data-k', 'knal');
        zetOnder(z.hoe === 'te_laat' ? `Te laat: geknald bij ${maal(knal)}` : `Geknald bij ${maal(knal)}`, 'knal');
        if (!hervat) {
          klank('hv.knal');
          try { el.lucht.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-8px,5px)' }, { transform: 'translate(7px,-4px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'translate(0,0)' }], { duration: 380, easing: 'ease-out' }); } catch (e) { /* oud */ }
        }
      }
      if (vk.laatsteId !== r.ronde_id) { strook.unshift(knal); strook.length = Math.min(strook.length, 20); vk.knal = strook.slice(); vk.laatsteId = r.ronde_id; schil.bewaar(); }
      tekenStrook();
      tekenBalk();
      if (!hervat) schil.feest(r, gewonnen ? tp + 60 : null);
      const netto = r.uit - r.inzet;
      schil.klaar(r, gewonnen ? `Uitgestapt op ${maal(z.x)}. Je krijgt ${geld(r.uit)}, netto plus ${geld(Math.abs(netto))}. Knal bij ${maal(knal)}.` : `Geknald bij ${maal(knal)}. Je verliest ${geld(r.inzet)}.`);
      brd.rondeKlaar();
      if (!brd.loopt()) { if (hervat) stil(); else brd.start(); }
      if (!hervat) volgendeAuto(r);
    }
    function toon(r, o) {
      if (!r || r.spel !== 'hoogvlieger') return;
      o = o || {};
      if (r.status === 'open') {
        if (fase === 'vlucht' && ronde && ronde.ronde_id === r.ronde_id) return;
        vliegUit(r, o.tAntw || w.performance.now());
        if (o.hervat) schil.melding('Je vlucht loopt nog.');
        return;
      }
      if (!o.nieuw && (fase === 'start' || fase === 'vlucht' || fase === 'uit') && (!ronde || ronde.ronde_id !== r.ronde_id)) { schil.klaar(r); return; }
      ronde = r;
      inzet = r.inzet || inzet;
      afloop(r, null, !o.nieuw);
    }

    // ---------------------------------------------------------------- automatisch uitstappen instellen
    function autoBlad(opener) {
      if (fase !== 'rust' && fase !== 'klaar') return;
      // stopgrens zoals bij de slots: je saldo min 10, 25 of 50 keer je inzet
      const S = schil.saldo();
      const grenzen = [10, 25, 50].map(n => Math.max(0, S - n * inzet)).filter((g, i, a) => a.indexOf(g) === i);
      let aantal = vk.autoAantal === 10 ? 10 : 25, grens = grenzen[Math.min(1, grenzen.length - 1)];
      const v = OW.venster({
        titel: 'Automatisch', uitleg: 'Je stapt vanzelf uit als de teller dit getal haalt. Met de hand eerder uitstappen kan altijd.',
        opener, klasse: 'blad--casino blad--hv',
        inhoud: h`<div class="hv-blad">
          <div class="hv-blad__snel" role="group" aria-label="Snel kiezen">${PRESETS.map(p => h`<button type="button" class="hv-blad__p" data-p="${p}" aria-pressed="${p === doel ? 'true' : 'false'}">${maal(p)}</button>`)}</div>
          <label class="hv-blad__veld"><span>Eigen getal (1,01 tot 1.000)</span><input type="text" inputmode="decimal" autocomplete="off" data-invoer value="${(doel / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2 })}"></label>
          <p class="hv-blad__kans" data-kans></p>
          <div class="sl-auto">
            <fieldset><legend>Automatisch spelen: aantal vluchten</legend><div class="schakel" role="radiogroup">
              ${[10, 25].map(n => h`<button type="button" role="radio" class="schakel__knop" data-aantal="${n}" aria-checked="${n === aantal ? 'true' : 'false'}">${n}</button>`)}</div></fieldset>
            <fieldset><legend>Stop als je saldo onder dit bedrag komt</legend><div class="schakel schakel--stapel" role="radiogroup">
              ${grenzen.map(g => h`<button type="button" role="radio" class="schakel__knop" data-grens="${g}" aria-checked="${g === grens ? 'true' : 'false'}">${OW.geld.tekst(g, { soort: 'bezit' })}</button>`)}</div></fieldset>
            <p class="hv-blad__kans">Hooguit 25 vluchten van ${geld(inzet)}. Het stopt bij een winst vanaf 20 keer je inzet en bij je stopgrens.</p>
          </div>
        </div>`,
        knoppen: [{ tekst: 'Start automatisch', soort: 'hoofd', doe: () => startAuto(aantal, grens) }, { tekst: 'Klaar' }]
      });
      const kans = () => { const k = v.el.querySelector('[data-kans]'); k.textContent = `Kans dat je ${maal(doel)} haalt: ${(97 / (doel / 100)).toLocaleString('nl-NL', { maximumFractionDigits: 2 })}%. Je krijgt dan ${geld(Math.floor(inzet * doel / 100))}.`; };
      const zet = (n) => {
        doel = Math.max(H().minUit, Math.min(H().maxDoel, Math.round(n)));
        vk.doel = doel; schil.bewaar(); tekenBalk(); kans();
        for (const b of v.el.querySelectorAll('[data-p]')) b.setAttribute('aria-pressed', +b.getAttribute('data-p') === doel ? 'true' : 'false');
      };
      kans();
      v.el.addEventListener('click', e => {
        const b = e.target.closest('[data-p]'), a = e.target.closest('[data-aantal]'), g = e.target.closest('[data-grens]');
        if (b) { zet(+b.getAttribute('data-p')); const i = v.el.querySelector('[data-invoer]'); i.value = (doel / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2 }); }
        if (a) { aantal = +a.getAttribute('data-aantal'); for (const x of v.el.querySelectorAll('[data-aantal]')) x.setAttribute('aria-checked', x === a ? 'true' : 'false'); }
        if (g) { grens = +g.getAttribute('data-grens'); for (const x of v.el.querySelectorAll('[data-grens]')) x.setAttribute('aria-checked', x === g ? 'true' : 'false'); }
      });
      v.el.addEventListener('input', e => {
        if (!e.target.matches('[data-invoer]')) return;
        const n = parseFloat(String(e.target.value).replace(/\./g, '').replace(',', '.'));
        if (Number.isFinite(n) && n >= 1.01 && n <= 1000) zet(n * 100);
      });
    }
    // ---------------------------------------------------------------- automatisch spelen (zoals de slots)
    function startAuto(aantal, grens) {
      if (fase !== 'rust' && fase !== 'klaar') return;
      aantal = Math.min(C.data.LIMIETEN.automatisch, aantal);
      vk.autoAantal = aantal; schil.bewaar();
      auto = { over: aantal, grens };
      schil.zeg(`Automatisch: ${aantal} vluchten, uitstappen bij ${maal(doel)}.`);
      volgendeAutoNu();
    }
    function volgendeAutoNu() {
      clearTimeout(autoTimer);
      if (!auto || gestopt) return;
      const wacht = laatsteStart + REM_MS - w.performance.now();
      if (wacht > 0) { autoTimer = setTimeout(volgendeAutoNu, wacht + 30); tekenBalk(); return; }
      if (schil.saldo() - inzet < auto.grens) return stopAuto('Automatisch gestopt: je stopgrens is bereikt.');
      auto.over--;
      opstijgen();
    }
    function volgendeAuto(r) {
      if (!auto) return;
      if (r.inzet > 0 && r.uit >= 20 * r.inzet) return stopAuto('Automatisch gestopt: winst vanaf 20 keer je inzet.');
      if (auto.over <= 0) return stopAuto('Automatisch spelen klaar.');
      if (schil.saldo() - inzet < auto.grens) return stopAuto('Automatisch gestopt: je stopgrens is bereikt.');
      tekenBalk();
      autoTimer = setTimeout(volgendeAutoNu, Math.max(900, laatsteStart + REM_MS - w.performance.now() + 30));
    }
    function stopAuto(zin) {
      clearTimeout(autoTimer);
      if (!auto) return;
      auto = null;
      tekenBalk();
      if (zin) { schil.melding(zin); schil.zeg(zin); }
    }

    // ---------------------------------------------------------------- invoer
    function bedien(wat, k, e) {
      if (wat === 'hoofd') { if (fase === 'vlucht') uitstappen(e && e.timeStamp); else if (auto) stopAuto('Automatisch spelen gestopt.'); else opstijgen(); }
      else if (wat === 'auto') { if (auto) stopAuto('Automatisch spelen gestopt.'); else autoBlad(k); }
      else if (wat === 'lager' || wat === 'hoger') {
        if (fase !== 'rust' && fase !== 'klaar') return;
        const t = treden(), i = t.indexOf(inzet) + (wat === 'hoger' ? 1 : -1);
        if (i >= 0 && i < t.length) { zetInzet(t[i]); schil.bewaar(); schil.geluid.speel('fiche'); tekenBalk(); schil.zeg('Inzet ' + geld(inzet)); }
      }
    }
    function opDown(e) {
      if (e.button !== 0) return;
      const k = e.target.closest('[data-hv]');
      if (!k || k.disabled) return;
      k.classList.add('is-druk');
      if (k.getAttribute('data-hv') === 'auto') return;            // venster opent bij click
      e.preventDefault();
      bedien(k.getAttribute('data-hv'), k, e);
    }
    function opUp() { for (const b of document.querySelectorAll('.hv-balk .is-druk')) b.classList.remove('is-druk'); }
    function opKlik(e) {
      const k = e.target.closest('[data-hv]');
      if (!k) return;
      if (k.getAttribute('data-hv') === 'auto') { bedien('auto', k); return; }
      if (e.detail !== 0) return;
      bedien(k.getAttribute('data-hv'), k, null);
    }
    function toets(e) {
      const t = e.target;
      const inVeld = t.closest && t.closest('input, select, textarea, a');
      if (inVeld) return false;
      if ((e.code === 'Space' || e.code === 'Enter') && !(t.closest && t.closest('button:not([data-hv="hoofd"])'))) {
        if (e.repeat) { e.preventDefault(); return true; }
        e.preventDefault();
        bedien('hoofd', el.hoofd, e);
        return true;
      }
      if (e.code === 'KeyA' && (fase === 'rust' || fase === 'klaar')) { e.preventDefault(); bedien('auto', el.auto); return true; }
      if ((e.code === 'Minus' || e.code === 'NumpadSubtract' || e.code === 'ArrowDown') && !e.ctrlKey) { e.preventDefault(); bedien('lager'); return true; }
      if ((e.code === 'Equal' || e.code === 'NumpadAdd' || e.code === 'ArrowUp') && !e.ctrlKey) { e.preventDefault(); bedien('hoger'); return true; }
      return false;
    }
    schil.balk.addEventListener('pointerdown', opDown);
    w.addEventListener('pointerup', opUp);
    w.addEventListener('pointercancel', opUp);
    schil.balk.addEventListener('click', opKlik);
    // terug in beeld midden in een vlucht: de lus weer aan (de server vliegt gewoon door)
    const zicht = () => { if (!document.hidden && (fase === 'vlucht' || fase === 'start') && !brd.loopt()) brd.start(); };
    document.addEventListener('visibilitychange', zicht);

    // ---------------------------------------------------------------- eerste beeld
    tekenStrook();
    zetOnder(`Automatisch uitstappen bij ${maal(doel)}`);
    tekenBalk();
    const sleutel = () => B + 'x' + HO + '@' + brd.dpr;
    function bakNu() {
      const c = BAK.get(sleutel());
      if (c) spr = c; else { bak(); BAK.set(sleutel(), spr); }
      stil();
    }
    function maatWissel() {
      const [b, hh] = maatNu();
      if (b === B && hh === HO && spr) return;
      B = b; HO = hh; brd.maat(B, HO); bakNu();
    }
    w.requestAnimationFrame(() => setTimeout(() => { if (!gestopt) maatWissel(); }, 0));
    let maatT = 0;
    const opResize = () => { clearTimeout(maatT); maatT = setTimeout(() => { if (!gestopt) maatWissel(); }, 150); };
    w.addEventListener('resize', opResize);

    const uitleg = {
      tabel() {
        const doelen = [101, 150, 200, 300, 500, 1000, 10000, 100000];
        return h`<div class="tabel-wrap"><table class="tabel hv-tabel"><thead><tr><th scope="col">Uitstappen op</th><th scope="col" class="r">Kans</th><th scope="col" class="r">Na</th><th scope="col" class="r">Bij ${geld(inzet)}</th></tr></thead>
          <tbody>${doelen.map(d => h`<tr${d === doel ? OW.ruw(' class="is-raak"') : ''}><th scope="row">${maal(d)}</th><td class="r">${(97 / (d / 100)).toLocaleString('nl-NL', { maximumFractionDigits: 3 })}%</td><td class="r">${(tijdVan(d) / 1000).toLocaleString('nl-NL', { maximumFractionDigits: 1 })} s</td><td class="r">${geld(Math.floor(inzet * d / 100))}</td></tr>`)}</tbody></table></div>
          <p class="kleur-2">Het knalpunt ligt vast als je opstijgt. Het tijdstip van je tik telt op de server: komt hij na de knal (met een kleine marge voor je verbinding), dan ben je te laat. Automatisch uitstappen staat altijd aan. Tussen twee vluchten zit minstens 4 seconden.</p>`;
      }
    };

    return {
      toon(r, o) { toon(r, Object.assign({}, o, { nieuw: false })); },
      toets,
      uitleg,
      limieten() { if (fase === 'rust' || fase === 'klaar') { zetInzet(inzet); tekenBalk(); } },
      stop() {
        gestopt = true;
        auto = null; clearTimeout(autoTimer);
        brd.weg(); clearTimeout(remTimer); clearTimeout(maatT);
        w.removeEventListener('pointerup', opUp); w.removeEventListener('pointercancel', opUp); w.removeEventListener('resize', opResize);
        document.removeEventListener('visibilitychange', zicht);
      },
      _: { fase: () => fase, ronde: () => ronde, inzet: () => inzet, x: () => xNu(w.performance.now()), t0: () => t0, doel: () => doel, zetDoel: n => { doel = n; vk.doel = n; tekenBalk(); },
        opstijgen, uitstappen, bord: brd, loopt: () => brd.loopt(), rtt: rttP90, auto: () => auto, startAuto }
    };
  }
})(globalThis);
