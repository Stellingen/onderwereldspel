/* paginas/stad-kijk.js: /game/stad, de Pixelstad in aanbouw (besluit eigenaar 12 dec, docs/revamp/bouw/STIJL.md).
 *
 * De stad ligt stil tot LID.STAD_OPENT (gedeeld/regels/lid.js, in de browser OW.regels.lid). Tot dan ziet een speler hier:
 * een getekende bouwplaats bij nacht (canvas, één keer getekend), de openingsdatum voluit met een afteller in dagen en uren,
 * wat er komt en voor wie, een knop terug naar de klussen en de aan-uitknop "Laat het me weten". Na de datum zegt de pagina
 * dat de stad eraan komt, zonder datum. Geen link naar /stad2 (server/routes/stad-dicht.js stuurt die hierheen).
 *
 * "Laat het me weten" zet alleen S.inst.meldingen.stad (het bestaande veld `meldingen` in gedeeld/stand-schema.js); kern/bewaar.js
 * neemt de stand mee naar de server zoals elke instelling. Er wordt niets verstuurd en niets beloofd.
 *
 * Geen tekenwerk op de klok: de afteller is een klein vak met als sleutel het aantal uren dat rest; een wekker (OW.wekker) op de
 * volgende hele uurgrens laat hem één keer per uur opnieuw tekenen.
 *
 *   OW.stadKijk.teken(canvas, {bord})   de bouwplaats in een canvas van 1440 × 600
 *   OW.stadKijk.open()                  is de stad open (OW.nu() ≥ STAD_OPENT)
 */
(function (w) {
  'use strict';
  const OW = w.OW;
  const { h } = OW;
  const TX = () => OW.teksten && OW.teksten.stadKijk;
  const ico = (n, k) => OW.ruw(`<svg class="${k || 'ico'}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`);
  const UUR = 3600000;

  // de openingsdatum uit LID; bestaat de constante (nog) niet, dan de datum uit het besluit van 12 dec
  const opentOp = () => {
    const L = OW.regels && OW.regels.lid;
    const t = L && +L.STAD_OPENT;
    return Number.isFinite(t) && t > 0 ? t : Date.UTC(2026, 11, 25, 11, 0, 0);
  };
  const open = () => OW.nu() >= opentOp();

  // ---------------------------------------------------------------- datum voluit: "vrijdag 25 december 2026" en "12:00"
  let fmt = null;
  function datum(ms) {
    if (!fmt) {
      const o = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
      try { fmt = new Intl.DateTimeFormat('nl-NL', Object.assign({ timeZone: 'Europe/Amsterdam' }, o)); } catch (e) { fmt = new Intl.DateTimeFormat('nl-NL', o); }
    }
    const d = {};
    for (const x of fmt.formatToParts(new Date(ms))) d[x.type] = x.value;
    return { dag: `${d.weekday} ${d.day} ${d.month} ${d.year}`, kort: `${d.day} ${d.month}`, tijd: `${d.hour}:${d.minute}` };
  }

  // ---------------------------------------------------------------- de bouwplaats bij nacht (canvas)
  const B = 1440, H = 600, G = 500;

  function toeval(zaad) {
    let a = zaad >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gloed(g, x, y, r, kleur, a) {
    const gl = g.createRadialGradient(x, y, 0, x, y, r);
    gl.addColorStop(0, `rgba(${kleur},${a})`); gl.addColorStop(1, `rgba(${kleur},0)`);
    g.fillStyle = gl; g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function lijn(g, pts, dik, kleur) {
    g.strokeStyle = kleur; g.lineWidth = dik; g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.stroke();
  }

  function tekenBouw(doek, o) {
    o = o || {};
    const bord = o.bord || {};
    const sleutel = [bord.boven, bord.naam, bord.onder, o.fontKlaar ? 1 : 0].join('|');
    if (doek.__bouw === sleutel) return;
    doek.__bouw = sleutel;
    if (doek.width !== B) doek.width = B;
    if (doek.height !== H) doek.height = H;
    const g = doek.getContext('2d');
    const rnd = toeval(25);
    const reflecties = [];
    const fKop = '"Big Shoulders Display","BSD-fb",Impact,sans-serif';          // de kopletter van het spel (--f-kop), zonder layout te lezen
    const raamVerloop = (y, hg) => { const r = g.createLinearGradient(0, y, 0, y + hg); r.addColorStop(0, '#FFE3A0'); r.addColorStop(1, '#E7A94A'); return r; };

    // lucht: diep blauwzwart, warme gloed van de stad aan de horizon
    const lucht = g.createLinearGradient(0, 0, 0, G);
    lucht.addColorStop(0, '#070D18'); lucht.addColorStop(0.45, '#121B31'); lucht.addColorStop(0.8, '#2A2A45'); lucht.addColorStop(1, '#4A3446');
    g.fillStyle = lucht; g.fillRect(0, 0, B, G);
    g.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) {
      g.globalAlpha = 0.2 + rnd() * 0.55;
      g.beginPath(); g.arc(rnd() * B, rnd() * 230, rnd() * 1.1 + 0.35, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    gloed(g, 1250, 92, 90, '243,231,200', 0.16);
    g.fillStyle = '#F3E7C8'; g.beginPath(); g.arc(1250, 92, 25, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(180,170,150,.35)'; g.beginPath(); g.arc(1242, 86, 6, 0, Math.PI * 2); g.arc(1259, 101, 4, 0, Math.PI * 2); g.fill();

    // achter: hoogbouw aan de Maas (Rotterdams silhouet) met een tuibrug
    const ver = '#18213A';
    const torens = [[40, 70, 230], [112, 44, 170], [520, 54, 285], [580, 38, 210], [1040, 60, 300], [1106, 42, 240], [1168, 70, 190], [1320, 52, 250], [1380, 46, 175]];
    for (const [x, b, hg] of torens) {
      const top = G - 20 - hg;
      g.fillStyle = ver; g.fillRect(x, top, b, hg + 20);
      g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x, top, Math.round(b * 0.35), hg + 20);
      for (let y = top + 10; y < G - 30; y += 11) for (let xx = x + 6; xx < x + b - 6; xx += 9) {
        if (rnd() < 0.11) { g.globalAlpha = 0.35 + rnd() * 0.45; g.fillStyle = rnd() < 0.8 ? '#F4C86A' : '#BFD8E6'; g.fillRect(xx, y, 4, 5); }
      }
      g.globalAlpha = 1;
      if (hg > 230) { g.fillStyle = ver; g.fillRect(x + b / 2 - 1, top - 34, 2, 34); gloed(g, x + b / 2, top - 36, 10, '255,60,50', 0.7); g.fillStyle = '#FF5A48'; g.fillRect(x + b / 2 - 1.5, top - 38, 3, 3); }
    }
    // schuin dak op één toren
    g.fillStyle = ver; g.beginPath(); g.moveTo(1040, G - 320); g.lineTo(1100, G - 360); g.lineTo(1100, G - 320); g.closePath(); g.fill();
    // tuibrug: geknikte pyloon met kabels
    g.strokeStyle = '#2A3552'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(250, G - 40); g.lineTo(262, G - 190); g.lineTo(240, G - 270); g.stroke();
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(160,180,210,.35)';
    for (let i = 0; i < 9; i++) {
      g.beginPath(); g.moveTo(244 + i * 0.6, G - 262 + i * 8); g.lineTo(290 + i * 22, G - 52); g.stroke();
      g.beginPath(); g.moveTo(244 + i * 0.6, G - 262 + i * 8); g.lineTo(230 - i * 18, G - 52); g.stroke();
    }
    g.lineCap = 'butt';
    g.fillStyle = '#222C45'; g.fillRect(60, G - 54, 400, 6);
    for (let x = 70; x < 460; x += 26) { g.fillStyle = 'rgba(255,220,150,.55)'; g.fillRect(x, G - 56, 3, 2); }

    // mist tussen de lagen
    const mist = g.createLinearGradient(0, G - 150, 0, G);
    mist.addColorStop(0, 'rgba(120,135,170,0)'); mist.addColorStop(0.7, 'rgba(120,135,170,.16)'); mist.addColorStop(1, 'rgba(150,140,160,.24)');
    g.fillStyle = mist; g.fillRect(0, G - 150, B, 150);

    // midden: grachtenpanden links en rechts (af, met licht)
    const STEEN = ['#5A3B33', '#3F4B55', '#6A3E33', '#33463F', '#4E3A40', '#5E4237'];
    const panden = [[-10, 96, 210, 'trap'], [88, 88, 180, 'hals'], [178, 104, 232, 'lijst'], [284, 92, 196, 'tuit'], [378, 86, 170, 'trap'],
      [1092, 94, 200, 'hals'], [1188, 108, 236, 'trap'], [1298, 90, 186, 'lijst'], [1390, 96, 214, 'tuit']];
    panden.forEach(([x, b, hg, vorm], n) => {
      const top = G - hg, x2 = x + b, mid = x + b / 2;
      g.fillStyle = STEEN[n % STEEN.length];
      g.beginPath();
      if (vorm === 'trap') {
        const s = b / 8, st = 13;
        g.moveTo(x, G); g.lineTo(x, top); g.lineTo(x + s, top); g.lineTo(x + s, top - st); g.lineTo(x + 2 * s, top - st); g.lineTo(x + 2 * s, top - 2 * st);
        g.lineTo(x + 3 * s, top - 2 * st); g.lineTo(x + 3 * s, top - 3 * st); g.lineTo(x2 - 3 * s, top - 3 * st); g.lineTo(x2 - 3 * s, top - 2 * st);
        g.lineTo(x2 - 2 * s, top - 2 * st); g.lineTo(x2 - 2 * s, top - st); g.lineTo(x2 - s, top - st); g.lineTo(x2 - s, top); g.lineTo(x2, top); g.lineTo(x2, G);
      } else if (vorm === 'hals') {
        g.moveTo(x, G); g.lineTo(x, top); g.bezierCurveTo(x + b * 0.12, top, x + b * 0.3, top - 6, x + b * 0.3, top - 18); g.lineTo(x + b * 0.3, top - 42);
        g.bezierCurveTo(x + b * 0.3, top - 52, x2 - b * 0.3, top - 52, x2 - b * 0.3, top - 42); g.lineTo(x2 - b * 0.3, top - 18);
        g.bezierCurveTo(x2 - b * 0.3, top - 6, x2 - b * 0.12, top, x2, top); g.lineTo(x2, G);
      } else if (vorm === 'tuit') {
        g.moveTo(x, G); g.lineTo(x, top); g.lineTo(mid - 10, top - 44); g.lineTo(mid + 10, top - 44); g.lineTo(x2, top); g.lineTo(x2, G);
      } else g.rect(x, top - 10, b, hg + 10);
      g.closePath(); g.fill();
      if (vorm === 'lijst') { g.globalAlpha = 0.5; g.fillStyle = '#D8D0C0'; g.fillRect(x - 3, top - 16, b + 6, 7); g.globalAlpha = 1; }
      const licht = g.createLinearGradient(x, top - 60, x2, G);
      licht.addColorStop(0, 'rgba(255,255,255,.12)'); licht.addColorStop(0.6, 'rgba(255,255,255,0)'); licht.addColorStop(1, 'rgba(0,0,0,.25)');
      g.fillStyle = licht; g.fillRect(x, top - 60, b, hg + 60);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x2 - 6, top, 6, hg);
      const kol = b > 100 ? 3 : 2, rijen = Math.floor((hg - 50) / 40), rb = 14, rh = 22, gat = (b - kol * rb) / (kol + 1);
      for (let r = 0; r < rijen; r++) for (let k = 0; k < kol; k++) {
        const wx = Math.round(x + gat + k * (rb + gat)), wy = top + 16 + r * 40;
        g.globalAlpha = 0.45; g.fillStyle = '#E9E2D2'; g.fillRect(wx - 2, wy - 2, rb + 4, rh + 4); g.globalAlpha = 1;
        if (rnd() < 0.45) { g.fillStyle = raamVerloop(wy, rh); g.fillRect(wx, wy, rb, rh); reflecties.push([wx + rb / 2, 0.5]); }
        else { g.fillStyle = '#141C26'; g.fillRect(wx, wy, rb, rh); }
        g.globalAlpha = 0.4; g.fillStyle = '#E9E2D2'; g.fillRect(wx, wy + rh / 2, rb, 1); g.fillRect(wx + rb / 2, wy, 1, rh); g.globalAlpha = 1;
      }
    });

    // het nieuwe pand: betonskelet van zes verdiepingen
    const BX = 520, BB = 380, VL = 50, LAGEN = 6, top = G - VL * LAGEN;
    // achterwand in de schaduw
    g.fillStyle = '#1A2029'; g.fillRect(BX, top, BB, G - top);
    // werklicht binnen (warm) op de open verdiepingen
    gloed(g, BX + 150, G - VL * 3.4, 120, '255,196,110', 0.22);
    gloed(g, BX + 300, G - VL * 4.5, 90, '255,210,140', 0.16);
    // onderste twee lagen: gevel van baksteen met ramen
    g.fillStyle = '#5B3A31'; g.fillRect(BX, G - VL * 2, BB, VL * 2);
    const gev = g.createLinearGradient(BX, 0, BX + BB, 0);
    gev.addColorStop(0, 'rgba(255,255,255,.10)'); gev.addColorStop(0.55, 'rgba(255,255,255,0)'); gev.addColorStop(1, 'rgba(0,0,0,.3)');
    g.fillStyle = gev; g.fillRect(BX, G - VL * 2, BB, VL * 2);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) {
      const wx = BX + 18 + k * 52, wy = G - VL * (r + 1) + 12;
      g.fillStyle = '#C9C1AE'; g.globalAlpha = 0.5; g.fillRect(wx - 2, wy - 2, 26, 30); g.globalAlpha = 1;
      const aan = (r === 1 && (k === 1 || k === 2 || k === 5)) || (r === 0 && k === 4);
      if (aan) { g.fillStyle = raamVerloop(wy, 26); g.fillRect(wx, wy, 22, 26); reflecties.push([wx + 11, 0.7]); }
      else { g.fillStyle = '#10161E'; g.fillRect(wx, wy, 22, 26); }
    }
    // kolommen en vloeren
    for (let i = 0; i <= 6; i++) {
      const cx = BX + i * (BB - 14) / 6;
      g.fillStyle = '#6D7279'; g.fillRect(cx, top, 14, G - VL * 2 - top);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(cx, top, 4, G - VL * 2 - top);
    }
    for (let l = 2; l <= LAGEN; l++) {
      const y = G - VL * l;
      g.fillStyle = '#7C828A'; g.fillRect(BX - 8, y - 4, BB + 16, 9);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(BX - 8, y - 4, BB + 16, 2);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(BX - 8, y + 5, BB + 16, 3);
    }
    // wapening steekt boven uit
    g.strokeStyle = '#8A6F55'; g.lineWidth = 1.5;
    for (let i = 0; i <= 6; i++) { const cx = BX + i * (BB - 14) / 6 + 7; for (const d of [-4, 0, 4]) { g.beginPath(); g.moveTo(cx + d, top - 4); g.lineTo(cx + d + (d / 2), top - 20 - (i % 2) * 6); g.stroke(); } }
    // bouwlampen binnen op de derde laag: een paar warme punten
    for (const [lx, ly] of [[BX + 120, G - VL * 2.55], [BX + 260, G - VL * 3.55], [BX + 330, G - VL * 2.55]]) {
      gloed(g, lx, ly, 26, '255,220,150', 0.55); g.fillStyle = '#FFE7B0'; g.fillRect(lx - 3, ly - 2, 6, 4);
    }
    // een bouwvakker als silhouet op de vierde laag
    g.fillStyle = '#0E1218';
    g.beginPath(); g.arc(BX + 212, G - VL * 4 - 31, 4.5, 0, Math.PI * 2); g.fill();
    g.fillRect(BX + 207, G - VL * 4 - 27, 10, 15); g.fillRect(BX + 208, G - VL * 4 - 13, 3.5, 10); g.fillRect(BX + 213, G - VL * 4 - 13, 3.5, 10);
    g.fillStyle = '#E8A23A'; g.beginPath(); g.ellipse(BX + 212, G - VL * 4 - 34, 6, 3, 0, Math.PI, 0); g.fill();

    // steigers voor de linkerhelft: staanders, regels, planken, schoren en net
    const SX = BX - 26, SB = 230, SL = 5;
    g.fillStyle = 'rgba(46,90,85,.30)'; g.fillRect(SX + 92, G - VL * 5, 92, VL * 3);
    g.strokeStyle = 'rgba(120,170,160,.22)'; g.lineWidth = 1;
    for (let y = G - VL * 5; y < G - VL * 2; y += 6) { g.beginPath(); g.moveTo(SX + 92, y); g.lineTo(SX + 184, y); g.stroke(); }
    for (let x = SX; x <= SX + SB; x += 46) lijn(g, [x, G, x, G - VL * SL - 14], 2.5, '#9AA3AB');
    for (let l = 1; l <= SL; l++) {
      const y = G - VL * l;
      lijn(g, [SX - 4, y + 10, SX + SB + 4, y + 10], 2, '#A3ACB4');
      g.fillStyle = '#8A6A3C'; g.fillRect(SX - 4, y + 12, SB + 8, 4);
      g.fillStyle = 'rgba(255,220,160,.25)'; g.fillRect(SX - 4, y + 12, SB + 8, 1);
      lijn(g, [SX - 4, y - 14, SX + SB + 4, y - 14], 1.5, 'rgba(163,172,180,.8)');
    }
    for (let l = 0; l < SL; l++) { const y = G - VL * l; const x = SX + (l % 2 ? 46 : 138); lijn(g, [x, y + 10, x + 46, y - VL + 10], 1.6, 'rgba(154,163,171,.75)'); }

    // rechts: werklamp op een mast met lichtbundel op de gevel
    const lampX = 1005, lampY = G - 150;
    const bundel = g.createRadialGradient(lampX, lampY, 0, lampX, lampY, 330);
    bundel.addColorStop(0, 'rgba(255,240,205,.28)'); bundel.addColorStop(1, 'rgba(255,240,205,0)');
    g.fillStyle = bundel; g.beginPath(); g.moveTo(lampX, lampY); g.lineTo(BX + 40, top - 40); g.lineTo(BX + 120, G); g.closePath(); g.fill();
    g.fillStyle = '#20262E'; g.fillRect(lampX - 2, lampY, 4, G - lampY);
    g.fillRect(lampX - 12, lampY - 6, 24, 12);
    gloed(g, lampX - 10, lampY, 40, '255,240,210', 0.6);
    g.fillStyle = '#FFF4D8'; g.fillRect(lampX - 13, lampY - 4, 4, 8);

    // torenkraan: mast, cabine, giek, contragiek met ballast, trekstangen, kat met last
    const KX = 930, KT = 92, KB = 16, GY = 86;
    const geel = '#C9932E', geelL = '#E9B44C', geelD = '#7D5A1E';
    lijn(g, [KX, G, KX, KT], 3, geelD); lijn(g, [KX + KB, G, KX + KB, KT], 3, geel);
    g.lineWidth = 1.4; g.strokeStyle = geelD; g.beginPath();
    for (let y = G; y > KT + 10; y -= 18) { g.moveTo(KX, y); g.lineTo(KX + KB, y - 9); g.lineTo(KX, y - 18); }
    g.stroke();
    g.fillStyle = '#3A3F46'; g.fillRect(KX - 14, G - 6, KB + 28, 8);
    // giek naar links, contragiek naar rechts
    const GL = 330, CR = 1080;
    lijn(g, [GL, GY, CR, GY], 3, geel);
    lijn(g, [GL + 6, GY + 12, KX, GY + 12], 2, geelD);
    g.lineWidth = 1.2; g.strokeStyle = geelD; g.beginPath();
    for (let x = GL + 6; x < KX - 10; x += 16) { g.moveTo(x, GY + 12); g.lineTo(x + 8, GY); g.lineTo(x + 16, GY + 12); }
    g.stroke();
    lijn(g, [GL, GY, GL + 6, GY + 12], 2, geel);
    // torenkop en trekstangen
    lijn(g, [KX + KB / 2, GY, KX + KB / 2, GY - 44], 3, geel);
    lijn(g, [KX + KB / 2, GY - 44, GL + 20, GY], 1.3, '#AE8A4A');
    lijn(g, [KX + KB / 2, GY - 44, CR - 10, GY], 1.3, '#AE8A4A');
    g.fillStyle = '#4A4F57'; g.fillRect(CR - 52, GY + 2, 40, 26);
    g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(CR - 52, GY + 2, 40, 4);
    // cabine met licht
    g.fillStyle = geel; g.fillRect(KX - 20, GY + 14, 26, 22);
    g.fillStyle = '#FFE3A0'; g.fillRect(KX - 17, GY + 18, 16, 10);
    gloed(g, KX - 9, GY + 23, 26, '255,220,150', 0.35);
    // obstakellichten
    for (const [x, y] of [[KX + KB / 2, GY - 46], [GL + 2, GY - 2], [CR - 2, GY - 2]]) { gloed(g, x, y, 16, '255,60,50', 0.75); g.fillStyle = '#FF6A55'; g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill(); }
    // kat met kabel en een stalen balk aan twee stroppen
    const KAT = 450, LY = 268;
    g.fillStyle = '#5A5F66'; g.fillRect(KAT - 9, GY + 12, 18, 7);
    lijn(g, [KAT - 2, GY + 19, KAT - 2, LY - 18], 1, 'rgba(200,205,210,.8)');
    lijn(g, [KAT + 2, GY + 19, KAT + 2, LY - 18], 1, 'rgba(200,205,210,.8)');
    g.fillStyle = '#C9932E'; g.fillRect(KAT - 6, LY - 22, 12, 8);
    lijn(g, [KAT, LY - 14, KAT - 46, LY], 1.2, 'rgba(210,210,210,.75)');
    lijn(g, [KAT, LY - 14, KAT + 46, LY], 1.2, 'rgba(210,210,210,.75)');
    g.fillStyle = '#8B3A2E'; g.fillRect(KAT - 64, LY, 128, 4); g.fillRect(KAT - 64, LY + 10, 128, 4); g.fillRect(KAT - 64, LY + 3, 128, 8);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(KAT - 64, LY + 4, 128, 5);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(KAT - 64, LY, 128, 1);

    // grond: nat asfalt met de spiegeling van alles wat brandt
    const grond = g.createLinearGradient(0, G, 0, H);
    grond.addColorStop(0, '#1A2029'); grond.addColorStop(1, '#090D12');
    g.fillStyle = grond; g.fillRect(0, G, B, H - G);
    // spiegeling: korte, golvende streepjes die naar onder vervagen
    for (const [x, a] of reflecties) {
      const y0 = G + 4 + rnd() * 6, len = 26 + rnd() * 34;
      const sp = g.createLinearGradient(0, y0, 0, y0 + len);
      sp.addColorStop(0, `rgba(244,200,106,${(a * (0.3 + rnd() * 0.2)).toFixed(2)})`); sp.addColorStop(1, 'rgba(244,200,106,0)');
      g.fillStyle = sp;
      for (let y = y0; y < y0 + len; y += 4) g.fillRect(x - 3 + Math.sin(y * 0.7) * 1.5, y, 6, 2);
    }
    g.fillStyle = 'rgba(255,240,210,.12)'; g.fillRect(lampX - 14, G + 4, 10, 70);

    // lantaarns voor (zoals in de straat)
    for (const lx of [120, 1250]) {
      gloed(g, lx, G - 68, 46, '255,217,138', 0.42);
      g.fillStyle = '#121A1F'; g.fillRect(lx - 2, G - 64, 4, 64);
      g.beginPath(); g.moveTo(lx - 7, G - 64); g.lineTo(lx + 7, G - 64); g.lineTo(lx + 5, G - 76); g.lineTo(lx - 5, G - 76); g.closePath(); g.fill();
      g.fillStyle = '#FFD98A'; g.fillRect(lx - 4.5, G - 74, 9, 8);
      g.globalAlpha = 0.22; g.fillStyle = '#FFD98A'; g.fillRect(lx - 4, G + 8, 8, 60); g.globalAlpha = 1;
    }

    // bouwhek: panelen met gaas op betonnen voeten
    const HL = 380, HR = 1080, HT = G - 62, HB = G + 30, PB = 100;
    for (let x = HL; x < HR; x += PB) {
      g.strokeStyle = 'rgba(170,180,188,.32)'; g.lineWidth = 1;
      g.beginPath();
      for (let gx = x + 6; gx < x + PB; gx += 7) { g.moveTo(gx, HT + 3); g.lineTo(gx, HB - 3); }
      for (let gy = HT + 6; gy < HB; gy += 9) { g.moveTo(x, gy); g.lineTo(x + PB, gy); }
      g.stroke();
      g.strokeStyle = '#8C949B'; g.lineWidth = 3; g.strokeRect(x + 1.5, HT, PB - 3, HB - HT);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 1, HT - 1, PB - 2, 1.5);
      g.fillStyle = '#4A4E52'; g.fillRect(x - 12, HB, 24, 10);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x - 12, HB, 24, 2);
    }
    // rood-witte schotbalk over twee panelen rechts
    g.save(); g.beginPath(); g.rect(880, HT + 30, 190, 10); g.clip();
    for (let x = 870; x < 1080; x += 20) { g.fillStyle = (x / 20) % 2 ? '#C9382E' : '#E9E2D2'; g.beginPath(); g.moveTo(x, HT + 40); g.lineTo(x + 10, HT + 30); g.lineTo(x + 20, HT + 30); g.lineTo(x + 10, HT + 40); g.fill(); }
    g.restore();
    // knipperlicht op het hek
    gloed(g, 1072, HT - 8, 22, '255,150,40', 0.7); g.fillStyle = '#FFB347'; g.beginPath(); g.arc(1072, HT - 8, 4, 0, Math.PI * 2); g.fill();

    // het bord
    const BW = 250, BH = 112, BXb = 600, BY = HT - 30;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(BXb + 6, BY + 8, BW, BH);
    const bordV = g.createLinearGradient(BXb, BY, BXb + BW, BY + BH);
    bordV.addColorStop(0, '#F1E6C6'); bordV.addColorStop(1, '#CDBF98');
    g.fillStyle = bordV; g.fillRect(BXb, BY, BW, BH);
    g.fillStyle = '#1E2A3A'; g.fillRect(BXb, BY, BW, 26);
    g.strokeStyle = '#9A8A62'; g.lineWidth = 2; g.strokeRect(BXb + 1, BY + 1, BW - 2, BH - 2);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#F4C86A'; g.font = `700 14px ${fKop}`;
    if ('letterSpacing' in g) g.letterSpacing = '3px';
    g.fillText(String(bord.boven || '').toUpperCase(), BXb + BW / 2, BY + 14);
    if ('letterSpacing' in g) g.letterSpacing = '1px';
    g.fillStyle = '#1B2230'; g.font = `700 36px ${fKop}`;
    g.fillText(String(bord.naam || '').toUpperCase(), BXb + BW / 2, BY + 56);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.fillStyle = '#8B2E25'; g.font = `700 15px ${fKop}`;
    g.fillText(String(bord.onder || ''), BXb + BW / 2, BY + 90);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(BXb, BY + 26, BW, 2);
    // schroeven
    g.fillStyle = '#6E6450';
    for (const [x, y] of [[8, 34], [BW - 8, 34], [8, BH - 8], [BW - 8, BH - 8]]) { g.beginPath(); g.arc(BXb + x, BY + y, 2, 0, Math.PI * 2); g.fill(); }
    // spiegeling van het bord
    const bs = g.createLinearGradient(0, HB + 12, 0, HB + 60);
    bs.addColorStop(0, 'rgba(241,230,198,.10)'); bs.addColorStop(1, 'rgba(241,230,198,0)');
    g.fillStyle = bs; g.fillRect(BXb + 20, HB + 12, BW - 40, 48);

    // vignet
    const vig = g.createRadialGradient(B / 2, H * 0.55, H * 0.4, B / 2, H * 0.55, B * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.45)');
    g.fillStyle = vig; g.fillRect(0, 0, B, H);
  }

  // ---------------------------------------------------------------- afteller: dagen en uren tot de opening
  function rest() {
    const ms = Math.max(0, opentOp() - OW.nu());
    const uren = Math.ceil(ms / UUR);
    return { uren, dagen: Math.floor(uren / 24), uur: uren % 24 };
  }
  function aftellerHtml() {
    const t = TX(), r = rest();
    // één keer per uur opnieuw: op de volgende uurgrens (en op het moment van openen)
    OW.wekker(opentOp() - (r.uren - 1) * UUR);
    return h`<p class="vh">${t.nogZin(r.dagen, r.uur)}</p>
      <div class="stadkijk-teller" aria-hidden="true">
        <span class="stadkijk-teller__nog">${t.nog}</span>
        <span class="stadkijk-teller__vak"><b>${r.dagen}</b><span>${t.dagen(r.dagen)}</span></span>
        <span class="stadkijk-teller__vak"><b>${r.uur}</b><span>${t.uur}</span></span>
      </div>`;
  }

  // ---------------------------------------------------------------- de stand van "Laat het me weten"
  const weten = () => !!(w.S && w.S.inst && w.S.inst.meldingen && w.S.inst.meldingen.stad);

  function opentHtml() {
    const t = TX();
    if (open()) {
      return h`<h2 class="kaart__titel" id="sk-open-t">${t.klaarKop}</h2><p class="stadkijk-open__klaar">${t.klaarTekst}</p>`;
    }
    const d = datum(opentOp());
    return h`<h2 class="stadkijk-open__boven" id="sk-open-t">${t.opent}</h2>
      <p class="stadkijk-open__datum"><span>${d.dag}</span> <span class="stadkijk-open__tijd">${t.om(d.tijd)}</span></p>
      <div data-vak="sk-teller"></div>`;
  }

  function geraamte() {
    const t = TX(), isOpen = open();
    return h`<div class="stadkijk">
      <section class="stadkijk-beeld" aria-labelledby="sk-t">
        <canvas class="stadkijk-beeld__doek" width="${B}" height="${H}" aria-hidden="true" data-eigen></canvas>
        <span data-vak="sk-beeld" hidden></span>
        <div class="stadkijk-beeld__tekst">
          <span class="chip stadkijk-chip">${ico('gereedschap', 'ico ico--s')}${t.chip}</span>
          <h1 id="sk-t" tabindex="-1">${isOpen ? t.kopKlaar : t.kop}</h1>
          <p>${isOpen ? t.zinKlaar : t.zin}</p>
        </div>
      </section>
      <div class="stadkijk-raster">
        <section class="kaart kaart--ruim stadkijk-open" aria-labelledby="sk-open-t">
          <div data-vak="sk-open"></div>
          <div class="stadkijk-weten" data-vak="sk-weten"></div>
        </section>
        <section class="kaart kaart--ruim stadkijk-wat" aria-labelledby="sk-wat-t">
          <h2 class="kaart__titel" id="sk-wat-t">${t.watKop}</h2>
          <ul class="stadkijk-wat__lijst" role="list">${t.wat.map(x => h`<li>
            <span class="rij__icoon rij__icoon--messing">${ico(x.ico)}</span>
            <div><h3>${x.kop}</h3><p>${x.tekst}</p></div></li>`)}</ul>
        </section>
      </div>
      <div class="knoppen stadkijk-knoppen">
        <a class="knop knop--hoofd knop--groot" href="/game/straat/klussen" data-nav>${ico('pijl-l', 'ico ico--s')}${t.knop}</a>
      </div>
    </div>`;
  }

  function wetenHtml() {
    const t = TX(), aan = weten();
    return h`<button type="button" class="knop stadkijk-weten__knop" aria-pressed="${aan ? 'true' : 'false'}" aria-describedby="sk-weten-uitleg" data-actie="stad-weten">
        <span class="stadkijk-weten__ico">${ico(aan ? 'vink' : 'bel', 'ico ico--s')}</span>${t.weten}<span class="stadkijk-weten__schakel" aria-hidden="true"></span></button>
      <p class="stadkijk-weten__uitleg" id="sk-weten-uitleg" aria-live="polite">${aan ? t.wetenAan : t.wetenUit}</p>`;
  }

  function bordTekst() {
    const t = TX().bord;
    return { boven: t.boven, naam: t.naam, onder: open() ? t.klaar : t.onder(datum(opentOp()).kort) };
  }

  OW.stadKijk = { teken: tekenBouw, open, datum, opentOp };

  OW.pagina('stad-kijk', {
    pad: '/game/stad', titel: 'De Pixelstad',
    bouw(root, p) {
      if (!open()) OW.wekker(opentOp());
      p.vak(root, () => [!!TX(), open()], () => (TX() ? geraamte() : ''));
      p.vak('sk-open', () => [!!TX(), open()], () => (TX() ? opentHtml() : ''));
      p.vak('sk-teller', () => [!!TX(), open() ? -1 : rest().uren], () => (TX() && !open() ? aftellerHtml() : ''));
      p.vak('sk-weten', () => [!!TX(), weten()], () => (TX() ? wetenHtml() : ''));

      // het beeld: één keer, opnieuw alleen als het bord iets anders zegt of de kopletter binnen is
      let fontKlaar = false;
      const teken = () => {
        const doek = root.querySelector('.stadkijk-beeld__doek');
        if (doek && TX()) tekenBouw(doek, { bord: bordTekst(), fontKlaar });
      };
      p.vak('sk-beeld', () => [!!TX(), open(), fontKlaar], () => { teken(); return ''; });
      if (document.fonts && document.fonts.load) {
        document.fonts.load('900 36px "Big Shoulders Display"').then(() => { fontKlaar = true; OW.na(false); }, () => {});
      }

      p.actie('stad-weten', (arg, el) => {
        const aan = !weten();
        const S = w.S;
        if (!S.inst.meldingen || typeof S.inst.meldingen !== 'object') S.inst.meldingen = {};
        if (aan) S.inst.meldingen.stad = true; else delete S.inst.meldingen.stad;
        // meteen zichtbaar in dezelfde handler
        if (el) {
          el.setAttribute('aria-pressed', aan ? 'true' : 'false');
          const u = root.querySelector('#sk-weten-uitleg');
          if (u) u.textContent = aan ? TX().wetenAan : TX().wetenUit;
        }
        OW.na();
      });
    }
  });
})(globalThis);
