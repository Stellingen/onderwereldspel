/* mg/teken/opdracht.js (M2-MG groep 5): het beeld van het opdrachtspel van Straat › Huurmoord (logica in
 * gedeeld/mg/opdracht.js).
 *
 * Een dak bij nacht. Aan de overkant een hoog pand met warme ramen en twee rails over de gevel; op een rail schuift een
 * rood-witte schietschijf. Het gouden vizierkruis staat stil midden op de rail van deze ronde. Jij staat vooraan op het dak,
 * van achteren gezien, en kijkt mee. Druk als het midden van de schijf in het kruis staat: raak klapt de schijf om met een
 * gouden ring; mis laat een rood kruisje achter op de plek van het vizier en de schijf schuift door. Geen mensen als doel.
 *
 * Mensen alleen via Persoon: jij uit de sprites van het raamwerk (achter, staan). Tekenen: lucht, stad, gevel en dak in lagen
 * vooraf; per beeld alleen de strook van de rail waar de schijf beweegt, en alles opnieuw bij een wissel.
 */
// tekst-check: uitzondering-bestand minteken rekenwerk in de code (x - 1), geen spelerstekst
(function (w) {
  'use strict';
  const MG = w.MG;
  if (!MG || !w.OW || !w.OW.mg || !w.OW.mg.opdracht) return;
  const L = w.OW.mg.opdracht;

  const B = 360, H = 640, KOP = 64;

  // Lagen plakken op het pixelraster van het doek: bron en doel op hele apparaatpixels, zodat de browser kopieert in plaats van
  // herbemonstert (sneller en scherper). ls = apparaatpixels per spel-eenheid van de laag.
  function plak(g, laag, ls, sx, sy, sb, sh, dx, dy) {
    const X = Math.round(sx * ls), Y = Math.round(sy * ls), W = Math.round(sb * ls), Hh = Math.round(sh * ls);
    if (W > 0 && Hh > 0) g.drawImage(laag, X, Y, W, Hh, Math.round(dx * ls) / ls, Math.round(dy * ls) / ls, W / ls, Hh / ls);
  }
  // een hele laag op 1 : 1 (de laag is round(640 × ls) hoog; naar 640 eenheden rekken zou elk beeld herbemonsteren)
  function heel(g, laag) {
    const ls = laag.width / B;
    g.drawImage(laag, 0, 0, laag.width, laag.height, 0, 0, B, laag.height / ls);
  }
  const RAIL = [236, 350];                    // hoogte van de twee rails (midden van de schijf)
  const KRUIS = 180, BAAN = 156, R = 30;      // het vizier, hoe ver de schijf begint, straal van de schijf
  const DAK = 512, JIJ = { x: 66, y: 616, h: 200 };
  const KLAP_MS = 360;
  const SLAG = '#0A0F13';

  let K = null, vorigeSleutel = '', vorigeStrook = '';

  function rr(g, x, y, b, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + b, y, x + b, y + h, r); g.arcTo(x + b, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + b, y, r); g.closePath();
  }
  function tekst(g, t, x, y, maat, kleur, gewicht, uitlijn, font) {
    g.font = `${gewicht || 600} ${maat}px ${font || K.fTekst}`;
    g.fillStyle = kleur; g.textAlign = uitlijn || 'center'; g.textBaseline = 'middle';
    g.fillText(t, x, y);
  }

  // ---------------------------------------------------------------- lagen vooraf
  function tekenStad(g) {
    const D = MG.decor;
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, H);
    D.lucht(g, B, DAK, { zaad: 21, sterren: 50, maan: { x: 300, y: 104, r: 11 } });
    D.skyline(g, B, { basis: 186, hoog: 80, zaad: 41 });
    // het pand aan de overkant: baksteen met ramen in rijen
    const x0 = 0, y0 = 160, x1 = B, y1 = 470;
    g.fillStyle = D.lin(g, 0, y0, 0, y1, [[0, '#3A2622'], [1, '#22150F']]); g.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let r = 0; r < 16; r++) for (let c = -1; c < 13; c++) {
      g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(c * 30 + (r % 2 ? 15 : 0), y0 + r * 20 + 18, 30, 2);
    }
    g.fillStyle = '#1A100D'; g.fillRect(x0, y0 - 8, x1 - x0, 10);           // dakrand
    g.fillStyle = '#5A3A30'; g.fillRect(x0, y0 - 8, x1 - x0, 2);
    const r = D.rng(9);
    for (const ry of [176, 290, 404]) for (let i = 0; i < 6; i++) {
      D.raam(g, 14 + i * 58, ry, 34, 46, { aan: r() < 0.55, gordijn: r() < 0.3 });
    }
    // twee rails over de gevel: een stalen balk met bevestigingen
    for (const y of RAIL) {
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y + R + 6, B, 6);
      g.fillStyle = '#5E6A74'; g.fillRect(0, y + R, B, 6);
      g.fillStyle = '#9AA7AE'; g.fillRect(0, y + R, B, 1);
      for (let x = 10; x < B; x += 50) { g.fillStyle = '#2A3138'; g.fillRect(x, y + R + 6, 6, 10); }
    }
    D.mist(g, 420, B, 80, 0.18);
    // ons dak vooraan: grind, rand en een schoorsteen
    g.fillStyle = D.lin(g, 0, DAK, 0, H, [[0, '#2A3036'], [1, '#14181C']]); g.fillRect(0, DAK, B, H - DAK);
    const r2 = D.rng(3);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + r2() * 0.05})`; g.fillRect(r2() * B, DAK + 8 + r2() * (H - DAK), 2, 1); }
    g.fillStyle = '#3E464E'; g.fillRect(0, DAK - 6, B, 10);
    g.fillStyle = '#5E6870'; g.fillRect(0, DAK - 6, B, 2);
    g.fillStyle = '#4A2E26'; g.fillRect(286, DAK - 70, 40, 72); g.fillStyle = '#5E3A30'; g.fillRect(286, DAK - 70, 26, 72);
    g.fillStyle = '#2A1A16'; g.fillRect(282, DAK - 76, 48, 8);
    D.gloed(g, 300, 104, 120, '#BFD3F2', 0.06);
    D.vignet(g, B, H, 0.4);
  }
  function tekenKop(g) {
    g.fillStyle = K.bgDiep; g.fillRect(0, 0, B, KOP);
    tekst(g, 'Druk als de schijf in het kruis staat', B / 2, 47, 16, K.tekst, 700, 'center', K.fKop);
    g.fillStyle = 'rgba(10,15,19,0.75)'; g.fillRect(0, 606, B, 34);
    tekst(g, 'Spatie, Enter of tik', 252, 623, 12, K.tekst2, 400);
  }
  // de schijf, vooraf: rood en wit met gouden rand (abstract doel)
  function schijf(g, x, y, klap) {
    g.save(); g.translate(x, y); g.scale(Math.max(0.08, 1 - klap), 1);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(3, 4, R, 0, Math.PI * 2); g.fill();
    const ringen = ['#E9E2D0', '#C8352E', '#E9E2D0', '#C8352E', '#E9B949'];
    for (let i = 0; i < ringen.length; i++) {
      g.fillStyle = ringen[i]; g.beginPath(); g.arc(0, 0, R * (1 - i * 0.2), 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#5A1A16'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(-R * 0.35, -R * 0.35, R * 0.35, 0, Math.PI * 2); g.fill();
    g.restore();
    // wagentje op de rail
    g.fillStyle = '#2A3138'; g.fillRect(x - 6, y + R - 2, 12, 6);
  }
  function kruis(g, y, kleur, breed) {
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = breed + 3;
    g.beginPath(); g.arc(KRUIS, y, R + 8, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = kleur; g.lineWidth = breed;
    g.beginPath(); g.arc(KRUIS, y, R + 8, 0, Math.PI * 2); g.stroke();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      g.beginPath(); g.moveTo(KRUIS + dx * (R + 2), y + dy * (R + 2)); g.lineTo(KRUIS + dx * (R + 18), y + dy * (R + 18)); g.stroke();
    }
    g.fillStyle = kleur; g.fillRect(KRUIS - 2, y - 2, 4, 4);
  }

  // ---------------------------------------------------------------- per beeld
  function pips(g, st) {
    const n = st.rondes, tussen = 22, x0 = Math.round(B / 2 - (n - 1) * tussen / 2), y = 20;
    for (let i = 0; i < n; i++) {
      const u = st.uitslagen[i], x = x0 + i * tussen;
      g.fillStyle = SLAG; g.fillRect(x - 6, y - 6, 14, 14);
      g.fillStyle = !u ? (i === st.ronde && st.fase !== 'klaar' ? K.messing : K.vlak3) : u === 'raak' || u === 'precies' ? K.geld : K.gezocht;
      g.fillRect(x - 7, y - 7, 14, 14);
    }
  }
  const goed = s => s === 'raak' || s === 'precies';

  // de strook van één rail: decor eronder, het vizier, de schijf en de uitslag
  function strook(g, tk, rail, st, t, alleen) {
    const y = RAIL[rail], ls = tk.laag('stad').width / B;
    const top = y - R - 24, hoog = 2 * R + 40;
    if (alleen) {
      plak(g, tk.laag('stad'), ls, 0, top, B, hoog, 0, top);
    }
    const l = st.laatste;
    const nu = st.fase === 'ronde' && st.rail === rail;
    const uit = l && l.soort !== 'wacht' && l.rail === rail && st.fase !== 'ronde' ? l : null;
    if (nu) kruis(g, y, K.messing, 3);
    else if (uit) kruis(g, y, goed(uit.soort) ? K.geld : K.gezocht, 3);
    let gx = null, klap = 0;
    if (nu) { const p = tk.spel.gat(t); if (p != null) gx = KRUIS + st.kant * p * BAAN; }
    else if (uit && uit.gat != null) {
      const na = t - uit.t;
      if (goed(uit.soort)) { gx = KRUIS + uit.kant * uit.gat * BAAN; klap = Math.min(1, na / KLAP_MS); }
      else gx = KRUIS + uit.kant * uit.gat * BAAN;
    }
    if (gx != null && gx > -R - 10 && gx < B + R + 10) schijf(g, Math.round(gx), y, klap);
    if (uit && goed(uit.soort) && t - uit.t < 500) {
      const f = (t - uit.t) / 500;
      g.strokeStyle = MG.decor.alfa('#F6D27A', 1 - f); g.lineWidth = 4;
      g.beginPath(); g.arc(KRUIS, y, R + 10 + f * 30, 0, Math.PI * 2); g.stroke();
    }
    if (uit && !goed(uit.soort)) {
      g.strokeStyle = K.gezocht; g.lineWidth = 4;
      g.beginPath(); g.moveTo(KRUIS - 7, y - 7); g.lineTo(KRUIS + 7, y + 7); g.moveTo(KRUIS + 7, y - 7); g.lineTo(KRUIS - 7, y + 7); g.stroke();
    }
  }

  function scene(g, tk, st, t) {
    const ls = tk.laag('stad').width / B;
    heel(g, tk.laag('stad'));
    strook(g, tk, 0, st, t, false);
    strook(g, tk, 1, st, t, false);
    if (tk.persoon) tk.persoon.teken(g, st.fase === 'klaar' ? 'staan:0' : 'achter:0', JIJ.x, JIJ.y, JIJ.h);
    plak(g, tk.laag('kop'), ls, 0, 0, B, KOP, 0, 0);
    plak(g, tk.laag('kop'), ls, 0, 606, B, 34, 0, 606);
    pips(g, st);
    // treffers op het dak: een stapel omgeklapte schijfjes
    for (let i = 0; i < st.treffers; i++) {
      g.fillStyle = '#C8352E'; g.fillRect(150 + i * 16, 566, 12, 12);
      g.fillStyle = '#E9E2D0'; g.fillRect(153 + i * 16, 569, 6, 6);
    }
  }

  const teken = {
    voorbereid(tk) {
      K = MG.kleuren();
      vorigeSleutel = ''; vorigeStrook = '';
      tk.laag('stad', tekenStad);
      tk.laag('kop', tekenKop);
    },
    beeld(g, spel, a, tk) {
      const t = tk.t, st = spel.staat(), l = st.laatste;
      tk.spel = spel;
      const sleutel = `${st.fase}|${st.ronde}|${l ? l.id + l.soort : ''}|${tk.doek.canvas.width}`;
      const anim = l && l.soort !== 'wacht' && t - l.t < 520;
      if (sleutel !== vorigeSleutel) {
        vorigeSleutel = sleutel;
        scene(g, tk, st, t);
        return;
      }
      // alleen de strook waar iets beweegt
      if (st.fase === 'ronde') {
        const p = spel.gat(t);
        const ss = `${st.rail}|${p == null ? '' : Math.round(p * 1000)}`;
        if (ss !== vorigeStrook) { vorigeStrook = ss; strook(g, tk, st.rail, st, t, true); }
      }
      if (anim && l.rail != null) strook(g, tk, l.rail, st, t, true);
    },
    hud(spel) {
      const st = spel.staat();
      return `Schijf ${Math.min(st.ronde + 1, st.rondes)} van ${st.rondes}`;
    }
  };

  MG.registreer('opdracht', {
    titel: 'Opdracht',
    uitleg: {
      tekst: 'Aan de overkant schuift een schijf over de rail. Druk op het moment dat het midden van de schijf in het gouden kruis staat. Eén kans per schijf.',
      toetsen: [['Spatie, Enter of tik', 'raken'], ['Escape of P', 'pauze']]
    },
    soort: 'timing',
    tabel: L.tabel,
    doek: { breed: B, hoog: H },
    logica: L,
    teken,
    persoon: { rijen: ['achter', 'staan'], hoogte: JIJ.h }
  });
})(globalThis);
